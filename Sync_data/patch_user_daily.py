# -*- coding: utf-8 -*-
"""
Factory/datasync/patch_user_daily.py —— User_daily 宽表 K线形态 9 列补丁
"""
import os, sys, time, traceback

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

import pandas as pd
from Infra.core import db
from Factory.nodes.calculators.indicators import calc_kline_indicators

NINE_COLS = ['daily_return', 'amplitude',
             'gap', 'upper_shadow', 'upper_shadow_ratio',
             'lower_shadow', 'lower_shadow_ratio',
             'body_change', 'body_change_ratio']


def run_patch():
    print("🚀 开始执行 User_daily 宽表 K线形态 9 列补丁...")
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
    # ============ 1. 读白名单（2 个维度）============
    # 给 MIN(日线ID) 起个别名 min_id，方便取字典
    wl_rows = db.query("SELECT 代码, MIN(日线ID) AS min_id FROM User_daily GROUP BY 代码")
    if not wl_rows:
        print("❌ User_daily 为空，白名单无法固化，终止。")
        return 0
    
    # 改成 r['代码'] 和 r['min_id']
    whitelist = {str(r['代码']).strip() for r in wl_rows if r['代码']}
    first_ids = {int(r['min_id']) for r in wl_rows if r['min_id']}
    print(f"📋 白名单 {len(whitelist)} 只（源 = User_daily）| 首行ID {len(first_ids)} 条")

    # ============ 2. 取每股首行前一日收盘（日线ID-1 → 日线 等值命中）============
    borrow_rows = db.query("""
        SELECT u.日线ID AS 首行ID, d.日线ID AS 借ID, d.日期 AS 借日, d.收盘 AS 前收
        FROM (SELECT 代码, MIN(日线ID) AS m FROM User_daily GROUP BY 代码) t
        JOIN User_daily u ON u.代码 = t.代码 AND u.日线ID = t.m
        JOIN 日线 d       ON d.日线ID + 0 = t.m + 0 - 1
    """)
    
    # 改成字典取值
    borrow = {int(r['首行ID']): float(r['前收']) for r in borrow_rows if r['前收'] is not None}
    print(f"📥 首行前一日收盘取到 {len(borrow)} / {len(whitelist)} 只"
          f"（缺 {len(whitelist) - len(borrow)} 只 → 首行 9 列 NULL）")
    
    for r in [r for r in borrow_rows if r['前收'] is not None][:3]:     
        print(f" 🔍 借数样例: User_daily首行 {r['首行ID']} ← 日线 {r['借ID']} @ {r['借日']} 前收 {r['前收']}")

    # ============ 3. 调算子计算 9 列并写回 ============
    in_clause = ",".join(repr(c) for c in sorted(whitelist))
    
    # 注意这里：既然现在返回字典，我们直接把 SQL 查出来的字段起个别名加上 _db
    # 这样 pd.DataFrame(rows) 出来直接就是我们要的列名
    cols_expr = ", ".join([f"{c} AS {c}_db" for c in NINE_COLS])
    rows = db.query(
        f"SELECT 日线ID, 代码, 日期, 开盘, 最高, 最低, 收盘, {cols_expr} "
        f"FROM User_daily WHERE 代码 IN ({in_clause}) ORDER BY 代码, 日期")
    
    if not rows:
        print("⚠️ 白名单内无数据行，终止。")
        return 0
        
    # 这里不用再传 columns 参数，字典本身就会带好列名
    df = pd.DataFrame(rows)
    
    base = ['日线ID', '代码', '日期', '开盘', '最高', '最低', '收盘']
    df['日线ID'] = df['日线ID'].astype(int)
    for c in base[3:]:
        df[c] = pd.to_numeric(df[c], errors='coerce')
    for c in NINE_COLS:
        df[c + '_db'] = pd.to_numeric(df[c + '_db'], errors='coerce')

    # 3.1 合成行：每股首行前插一行（只填 收盘 = 前一日 close），供 shift(1) 咬到
    syn = df[df['日线ID'].isin(first_ids)][base].copy()
    syn['开盘'] = None; syn['最高'] = None; syn['最低'] = None
    syn['收盘'] = syn['日线ID'].map(borrow)      
    syn['_syn'] = 1
    df['_syn'] = 0
    df = pd.concat([syn, df], ignore_index=True) \
           .sort_values(['代码', '日期', '_syn'],
                        ascending=[True, True, False],   
                        kind='stable').reset_index(drop=True)

    # 3.2 daily_return / amplitude（合成行已就位，首行 prev_close 咬到前一日）
    prev_close = df.groupby('代码', sort=False)['收盘'].shift(1)
    rng = df['最高'] - df['最低']
    df['daily_return'] = ((df['收盘'] / prev_close - 1) * 100).round(2)
    df['amplitude']    = (rng / prev_close * 100).round(2)

    # 3.3 K线 7 列：调算子（含一字板 safe_rng → 3 个 ratio 列置 0）
    df = calc_kline_indicators(df, overwrite=True)

    # 3.4 剥合成行
    df = df[df['_syn'] == 0].drop(columns='_syn').reset_index(drop=True)

    # 3.5 体检（幂等保障）：重算 vs 库内存量非空，超容差即报错
    TOL = 0.011
    for c in NINE_COLS:
        both = df[c].notna() & df[c + '_db'].notna()
        bad = both & ((df[c] - df[c + '_db']).abs() > TOL)
        if bad.any():
            print(f"❌ 体检失败: {c} 重算与存量不符 {int(bad.sum())} 处，样例:")
            print(df.loc[bad, base + [c, c + '_db']].head(6).to_string(index=False))
            raise SystemExit(1)
    print("🩺 体检通过: 重算值与库内存量一致（或存量本为 NULL）")

    # 3.6 异常值护栏
    LIMIT = 999.99
    bad_cell = df[NINE_COLS].abs() > LIMIT      
    if bool(bad_cell.any(axis=1).any()):
        print(f"⚠️ 异常值 {int(bad_cell.any(axis=1).sum())} 行 / {int(bad_cell.values.sum())} 格"
              f"（|值| 超 ±{LIMIT}，源=脏OHLC），跳过不写，样例:")
        print(df.loc[bad_cell.any(axis=1), base + NINE_COLS].head(3).to_string(index=False))
        df[NINE_COLS] = df[NINE_COLS].mask(bad_cell)   

    # 3.7 批量写回
    todo = df[NINE_COLS].notna().any(axis=1)
    sub = df.loc[todo, NINE_COLS + ['日线ID']]
    n = len(sub)
    if n == 0:
        print("✅ 9 列已全部就位，共计 0 行。")
        return 0

    BATCH = 500
    ids = sub['日线ID'].astype(int).tolist()
    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]] for c in NINE_COLS}

    done = 0
    for k in range(0, n, BATCH):
        chunk = ids[k:k + BATCH]
        m = len(chunk)
        set_expr = ", ".join(
            f"{c}=CASE 日线ID " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
            for c in NINE_COLS)
        sql = (f"UPDATE User_daily SET {set_expr} "
               f"WHERE 日线ID IN ({','.join(['%s'] * m)})")
        params = []
        for c in NINE_COLS:                       
            for i in range(m):
                params += [chunk[i], vals[c][k + i]]
        params += chunk                           
        db.execute(sql, tuple(params))
        if hasattr(db, 'commit'):
            db.commit()
        done += m
        print(f" ⏳ 已写回 {done}/{n} ...")
    print(f" ✅ 9 列写回完成，共 {n} 行。")
    return n

if __name__ == "__main__":
    run_patch()