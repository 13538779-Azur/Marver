# -*- coding: utf-8 -*-
"""
Sync_data/patch_first_day.py —— 一次性补齐 User_daily 中所有股票的 2024-01-02 K线形态及四价数据
"""
import os, sys, time, traceback

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(current_dir)
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

import pandas as pd
from Infra.core import db
from Factory.nodes.calculators.indicators import calc_kline_indicators, calc_ohlc_pct

# 本次需要写入的 11 列（排除了已被 gap 和 daily_return 替代的 open_pct/close_pct）
TARGET_COLS = [
    'daily_return', 'amplitude', 'gap',
    'upper_shadow', 'upper_shadow_ratio', 'lower_shadow', 'lower_shadow_ratio',
    'body_change', 'body_change_ratio', 'high_pct', 'low_pct'
]

TARGET_DATE = '2024-01-02'

def run_patch():
    print(f"🚀 开始补齐 {TARGET_DATE} 的 11 列数据...")
    t0 = time.time()
    try:
        total = _do_patch()
        print(f"🎉 补丁执行完毕！总更新行数: {total}。耗时: {time.time() - t0:.2f} 秒。")
    except Exception as e:
        print(f"❌ 补丁执行异常: {e}")
        traceback.print_exc()

def _do_patch() -> int:
    # 1. 获取白名单（User_daily 的所有股票）以及它们在目标日的 日线ID
    wl_rows = db.query(f"SELECT 代码, 日线ID FROM User_daily WHERE 日期 = '{TARGET_DATE}'")
    if not wl_rows:
        print(f"❌ User_daily 中找不到 {TARGET_DATE} 的数据，终止。")
        return 0
    
    whitelist = {str(r['代码']).strip() for r in wl_rows if r['代码']}
    # 建立当前日期 日线ID 的映射，方便后续匹配
    current_ids = {int(r['日线ID']) for r in wl_rows if r['日线ID']}
    print(f"📋 白名单 {len(whitelist)} 只 | 目标日行数 {len(current_ids)} 条")

    # 2. 借 2023-12-29 的昨收（基于 日线ID - 1）
    borrow_rows = db.query(f"""
        SELECT u.日线ID AS 当日ID, d.收盘 AS 前收
        FROM User_daily u
        JOIN 日线 d ON d.日线ID + 0 = u.日线ID + 0 - 1
        WHERE u.日期 = '{TARGET_DATE}'
    """)
    borrow = {int(r['当日ID']): float(r['前收']) for r in borrow_rows if r['前收'] is not None}
    print(f"📥 2023-12-29 昨收取到 {len(borrow)} / {len(whitelist)} 只")

    # 3. 从日线表拉取这 2000 多只股票的 OHLC 数据
    in_clause = ",".join(repr(c) for c in sorted(whitelist))
    base = ['日线ID', '代码', '日期', '开盘', '最高', '最低', '收盘']
    rows = db.query(
        f"SELECT {', '.join(base)} FROM 日线 WHERE 日期 = '{TARGET_DATE}' AND 代码 IN ({in_clause})")
    
    if not rows:
        return 0
        
    df = pd.DataFrame(rows)
    df['日线ID'] = df['日线ID'].astype(int)
    for c in base[3:]:
        df[c] = pd.to_numeric(df[c], errors='coerce')

    # 3.1 合成行：为了 shift(1) 能咬到昨收，在每个首行前塞一个假行
    # 因为现在的 df 只有一天，我们需要给每只股票造一个前置行
    syn = df.copy()
    syn['开盘'] = None; syn['最高'] = None; syn['最低'] = None
    syn['收盘'] = syn['日线ID'].map(borrow) # 填入借来的前收
    syn['_syn'] = 1
    df['_syn'] = 0
    
    # 拼接并排序
    df = pd.concat([syn, df], ignore_index=True) \
           .sort_values(['代码', '_syn'], ascending=[True, False], kind='stable').reset_index(drop=True)

    # 3.2 调算子计算形态和四价
    df = calc_kline_indicators(df, overwrite=True)
    df = calc_ohlc_pct(df, overwrite=True)

    # 3.3 剥掉合成行，只保留真实数据
    df = df[df['_syn'] == 0].drop(columns='_syn').reset_index(drop=True)

    # 3.4 异常值护栏
    LIMIT = 999.99
    bad_cell = df[TARGET_COLS].abs() > LIMIT      
    if bool(bad_cell.any(axis=1).any()):
        df[TARGET_COLS] = df[TARGET_COLS].mask(bad_cell)   

    # 3.5 批量 UPDATE 写回
    todo = df[TARGET_COLS].notna().any(axis=1)
    sub = df.loc[todo, TARGET_COLS + ['日线ID']]
    n = len(sub)
    if n == 0:
        print("✅ 目标列已全部就位，无需更新。")
        return 0

    BATCH = 500
    ids = sub['日线ID'].astype(int).tolist()
    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]] for c in TARGET_COLS}

    done = 0
    for k in range(0, n, BATCH):
        chunk = ids[k:k + BATCH]
        m = len(chunk)
        set_expr = ", ".join(
            f"{c}=CASE 日线ID " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
            for c in TARGET_COLS)
        sql = (f"UPDATE User_daily SET {set_expr} "
               f"WHERE 日线ID IN ({','.join(['%s'] * m)})")
        params = []
        for c in TARGET_COLS:                       
            for i in range(m):
                params += [chunk[i], vals[c][k + i]]
        params += chunk                           
        db.execute(sql, tuple(params))
        if hasattr(db, 'commit'):
            db.commit()
        done += m
        print(f" ⏳ 已写回 {done}/{n} ...")
        
    print(f" ✅ 2024-01-02 首批数据写回完成，共 {n} 行。")
    return n

if __name__ == "__main__":
    run_patch()