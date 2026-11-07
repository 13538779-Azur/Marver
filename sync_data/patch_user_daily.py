# -*- coding: utf-8 -*-
"""
Factory/datasync/patch_user_daily.py —— User_daily 宽表 最高/最低涨幅 补丁
"""
import os, sys, time, traceback

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(current_dir)
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

import pandas as pd
from infra.core import db
from factory.process.nodes.calculators.indicators import calc_ohlc_pct

# 这次只补这 2 列
NEW_COLS = ['high_pct', 'low_pct']


def run_patch():
    print("🚀 开始执行 User_daily 宽表 最高/最低涨幅 补丁...")
    t0 = time.time()
    try:
        total = _do_patch()
        print(f"🎉 补丁执行完毕！总更新行数: {total}。耗时: {time.time() - t0:.2f} 秒。")
    except SystemExit:
        raise
    except Exception as e:
        print(f"❌ 补丁执行异常: {e}")
        traceback.print_exc()
        sys.exit(1)


def _do_patch() -> int:
    # ============ 1. 读白名单与首行ID ============
    wl_rows = db.query("SELECT 代码, MIN(日线ID) AS min_id FROM User_daily GROUP BY 代码")
    if not wl_rows:
        print("❌ User_daily 为空，终止。")
        return 0
    
    whitelist = {str(r['代码']).strip() for r in wl_rows if r['代码']}
    first_ids = {int(r['min_id']) for r in wl_rows if r['min_id']}
    print(f"📋 白名单 {len(whitelist)} 只 | 首行ID {len(first_ids)} 条")

    # ============ 2. 借首行前一日收盘 ============
    borrow_rows = db.query("""
        SELECT u.日线ID AS 首行ID, d.日线ID AS 借ID, d.日期 AS 借日, d.收盘 AS 前收
        FROM (SELECT 代码, MIN(日线ID) AS m FROM User_daily GROUP BY 代码) t
        JOIN User_daily u ON u.代码 = t.代码 AND u.日线ID = t.m
        JOIN 日线 d       ON d.日线ID + 0 = t.m + 0 - 1
    """)
    borrow = {int(r['首行ID']): float(r['前收']) for r in borrow_rows if r['前收'] is not None}
    print(f"📥 首行前一日收盘取到 {len(borrow)} / {len(whitelist)} 只")

    # ============ 3. 取基础数据 ============
    in_clause = ",".join(repr(c) for c in sorted(whitelist))
    base = ['日线ID', '代码', '日期', '开盘', '最高', '最低', '收盘']
    rows = db.query(
        f"SELECT {', '.join(base)} FROM User_daily WHERE 代码 IN ({in_clause}) ORDER BY 代码, 日期")
    
    if not rows:
        return 0
        
    df = pd.DataFrame(rows)
    df['日线ID'] = df['日线ID'].astype(int)
    for c in base[3:]:
        df[c] = pd.to_numeric(df[c], errors='coerce')

    # 3.1 合成行：给首行前插假行以提供前收
    syn = df[df['日线ID'].isin(first_ids)][base].copy()
    syn['开盘'] = None; syn['最高'] = None; syn['最低'] = None
    syn['收盘'] = syn['日线ID'].map(borrow)      
    syn['_syn'] = 1
    df['_syn'] = 0
    df = pd.concat([syn, df], ignore_index=True) \
           .sort_values(['代码', '日期', '_syn'],
                        ascending=[True, True, False],   
                        kind='stable').reset_index(drop=True)

    # 3.2 调算子计算（内部会算 high_pct 和 low_pct）
    df = calc_ohlc_pct(df, overwrite=True)

    # 3.3 剥离合成行
    df = df[df['_syn'] == 0].drop(columns='_syn').reset_index(drop=True)

    # 3.4 异常值护栏
    LIMIT = 999.99
    bad_cell = df[NEW_COLS].abs() > LIMIT      
    if bool(bad_cell.any(axis=1).any()):
        df[NEW_COLS] = df[NEW_COLS].mask(bad_cell)   

    # 3.5 批量写回（只更新这 2 列）
    todo = df[NEW_COLS].notna().any(axis=1)
    sub = df.loc[todo, NEW_COLS + ['日线ID']]
    n = len(sub)
    if n == 0:
        print("✅ 新增 2 列已全部就位，共计 0 行。")
        return 0

    BATCH = 500
    ids = sub['日线ID'].astype(int).tolist()
    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]] for c in NEW_COLS}

    done = 0
    for k in range(0, n, BATCH):
        chunk = ids[k:k + BATCH]
        m = len(chunk)
        set_expr = ", ".join(
            f"{c}=CASE 日线ID " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
            for c in NEW_COLS)
        sql = (f"UPDATE User_daily SET {set_expr} "
               f"WHERE 日线ID IN ({','.join(['%s'] * m)})")
        params = []
        for c in NEW_COLS:                       
            for i in range(m):
                params += [chunk[i], vals[c][k + i]]
        params += chunk                           
        db.execute(sql, tuple(params))
        if hasattr(db, 'commit'):
            db.commit()
        done += m
        print(f" ⏳ 已写回 {done}/{n} ...")
    print(f" ✅ 新增 2 列写回完成，共 {n} 行。")
    return n

if __name__ == "__main__":
    run_patch()