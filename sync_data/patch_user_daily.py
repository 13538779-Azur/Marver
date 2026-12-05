# -*- coding: utf-8 -*-
"""patch_user_daily.py —— User_daily 比值列补丁

role: 给 User_daily 的三个比值列重算并回写
not_do: 不做增量同步、不改其它列、不在运行时调用
surface: run_patch()；_do_patch() -> int
debt: 依赖 calculators 的 kline 逻辑；一次性脚本，仅作留痕
"""
import os, sys, time, traceback

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(current_dir)
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

import pandas as pd
from infra.core import db
from algorithm.calculators.indicators.kline import (
    _upper_shadow_ratio, _lower_shadow_ratio, _body_change_ratio
)

# 这次只补这 3 列（分母为振幅的百分比口径）
NEW_COLS = ['upper_shadow_ratio', 'lower_shadow_ratio', 'body_change_ratio']


def run_patch():
    print("🚀 开始执行 User_daily 宽表 high/low涨幅 补丁...")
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
    wl_rows = db.query("SELECT code, MIN(day_id) AS min_id FROM User_daily GROUP BY code")
    if not wl_rows:
        print("❌ User_daily 为空，终止。")
        return 0
    
    whitelist = {str(r['code']).strip() for r in wl_rows if r['code']}
    first_ids = {int(r['min_id']) for r in wl_rows if r['min_id']}
    print(f"📋 白名单 {len(whitelist)} 只 | 首行ID {len(first_ids)} 条")

    # ============ 2. 借首行前一日close ============
    borrow_rows = db.query("""
        SELECT u.day_id AS first_day_id, d.day_id AS borrowed_day_id, d.date AS borrowed_date, d.close AS prev_close
        FROM (SELECT code, MIN(day_id) AS m FROM User_daily GROUP BY code) t
        JOIN User_daily u ON u.code = t.code AND u.day_id = t.m
        JOIN 日线 d       ON d.day_id + 0 = t.m + 0 - 1
    """)
    borrow = {int(r['first_day_id']): float(r['prev_close']) for r in borrow_rows if r['prev_close'] is not None}
    print(f"📥 首行前一日close取到 {len(borrow)} / {len(whitelist)} 只")

    # ============ 3. 取基础数据 ============
    in_clause = ",".join(repr(c) for c in sorted(whitelist))
    base = ['day_id', 'code', 'date', 'open', 'high', 'low', 'close']
    # 只写 3 个 ratio；依赖列只读带入，不重算
    deps = ['amplitude', 'upper_shadow', 'lower_shadow', 'body_change']
    rows = db.query(
        f"SELECT {', '.join(base + deps)} FROM User_daily WHERE code IN ({in_clause}) ORDER BY code, date")
    
    if not rows:
        return 0
        
    df = pd.DataFrame(rows)
    df['day_id'] = df['day_id'].astype(int)
    for c in base[3:] + deps:
        df[c] = pd.to_numeric(df[c], errors='coerce')

    # 3.1 合成行：给首行前插假行以提供前收
    syn = df[df['day_id'].isin(first_ids)][base].copy()
    syn['open'] = None; syn['high'] = None; syn['low'] = None
    syn['close'] = syn['day_id'].map(borrow)      
    syn['_syn'] = 1
    df['_syn'] = 0
    df = pd.concat([syn, df], ignore_index=True) \
           .sort_values(['code', 'date', '_syn'],
                        ascending=[True, True, False],   
                        kind='stable').reset_index(drop=True)

    # 3.2 只算三个比值（依赖列只读，不重写）
    df = _upper_shadow_ratio(df, overwrite=True)
    df = _lower_shadow_ratio(df, overwrite=True)
    df = _body_change_ratio(df, overwrite=True)

    # 3.3 剥离合成行
    df = df[df['_syn'] == 0].drop(columns='_syn').reset_index(drop=True)

    # 3.4 异常值护栏
    LIMIT = 999.99
    bad_cell = df[NEW_COLS].abs() > LIMIT      
    if bool(bad_cell.any(axis=1).any()):
        df[NEW_COLS] = df[NEW_COLS].mask(bad_cell)   

    # 3.5 批量写回（只更新这 2 列）
    todo = df[NEW_COLS].notna().any(axis=1)
    sub = df.loc[todo, NEW_COLS + ['day_id']]
    n = len(sub)
    if n == 0:
        print("✅ 新增 2 列已全部就位，共计 0 行。")
        return 0

    BATCH = 500
    ids = sub['day_id'].astype(int).tolist()
    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]] for c in NEW_COLS}

    done = 0
    for k in range(0, n, BATCH):
        chunk = ids[k:k + BATCH]
        m = len(chunk)
        set_expr = ", ".join(
            f"{c}=CASE day_id " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
            for c in NEW_COLS)
        sql = (f"UPDATE User_daily SET {set_expr} "
               f"WHERE day_id IN ({','.join(['%s'] * m)})")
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