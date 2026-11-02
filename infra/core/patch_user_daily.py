# -*- coding: utf-8 -*-
"""
Infra/core/patch_user_daily.py —— User_daily 宽表字段补丁
  - CP / TP / 盘后异动：SQL 关联源表(日线)分批补齐
  - TA3/TA5：读全量 → indicators 算子重算 → 存量体检 → 只写 NULL 格
    （不再依赖 日均线；算法 = 换手率TR 滚动均值，与 MA 家族同款）
"""
import os
import sys
import time

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

import pandas as pd

from Infra.core import loader
from Infra.support.indicators import calc_ta3_ta5


def patch_ta3_ta5() -> int:
    print("🔄 正在重算字段: TA3_TA5（TR 后视滚动均值，窗口 (Di-n+1, Di)，MA 同款）...")
    t0 = time.time()

    rows = loader.query(
        "SELECT 日线ID, 代码, 日期, 换手率TR, TA3, TA5 "
        "FROM User_daily ORDER BY 代码, 日期"
    )
    df = pd.DataFrame(rows, columns=['日线ID', '代码', '日期', '换手率TR', 'TA3_db', 'TA5_db'])
    df['换手率TR'] = pd.to_numeric(df['换手率TR'])
    df['TA3_db'] = pd.to_numeric(df['TA3_db'], errors='coerce')
    df['TA5_db'] = pd.to_numeric(df['TA5_db'], errors='coerce')

    df = calc_ta3_ta5(df, overwrite=True)

    TOL = 0.0011  # 容忍末位进位差 0.001
    # 旁证：前视窗口 (Di,Di+1,Di+2) 均值 —— 用于鉴别存量旧值是否为未来函数
    fwd3 = (df.groupby('代码')['换手率TR']
              .transform(lambda x: x.rolling(3, min_periods=3).mean().shift(-2))
              .round(3))

    w3 = df['TA3_db'].isna() | ((df['TA3'] - df['TA3_db']).abs() > TOL)
    w5 = df['TA5_db'].isna() | ((df['TA5'] - df['TA5_db']).abs() > TOL)
    todo = w3 | w5

    for new_col, old_col, wcol in [('TA3', 'TA3_db', w3), ('TA5', 'TA5_db', w5)]:
        need = int((df[old_col].isna() & wcol).sum())
        print(f"    📊 {new_col}: 补 NULL {need} 格 | 覆盖可疑旧值 {int(wcol.sum()) - need} 格")

    idx_bad = df.index[w3 & df['TA3_db'].notna()]
    if len(idx_bad):  # 眼见为实：首个分歧行起 7 行，看 TA3_db 是否 = fwd3
        i = idx_bad[0]
        win = df.iloc[i:min(i + 7, len(df))][['代码', '日期', '换手率TR', 'TA3', 'TA3_db']].copy()
        win['fwd3'] = fwd3.iloc[i:min(i + 7, len(df))]
        print("    🔍 分歧样例（若 TA3_db 列 = fwd3 列，未来函数实锤）：")
        print(win.to_string(index=False))

    bad_total = int((w3 & df['TA3_db'].notna()).sum())
    if bad_total:
        hits = int((w3 & df['TA3_db'].notna() & fwd3.notna()
                    & ((fwd3 - df['TA3_db']).abs() <= TOL)).sum())
        print(f"    🔍 旁证: TA3 可疑旧值 {bad_total} 格中 {hits} 格 = 前视均值")

    n = int(todo.sum())
    if n == 0:
        print(" ✅ TA3/TA5 已全部就位，共计 0 行。")
        return 0
    print(f"    📊 共需写回 {n} 行 ...")

    sql = ("UPDATE User_daily SET TA3 = COALESCE(%s, TA3), TA5 = COALESCE(%s, TA5) "
           "WHERE 日线ID = %s")
    params = [
        (round(v3, 3) if w3i else None,
         round(v5, 3) if w5i else None,
         int(id_))
        for v3, v5, id_, w3i, w5i
        in zip(df.loc[todo, 'TA3'], df.loc[todo, 'TA5'],
               df.loc[todo, '日线ID'], w3[todo], w5[todo])
    ]

    batch, done = 10000, 0
    if hasattr(loader, 'executemany'):
        for k in range(0, n, batch):
            loader.executemany(sql, params[k:k + batch])
            done = min(k + batch, n)
            print(f"    ⏳ 已写回 {done}/{n} ...")
    else:
        for p in params:
            loader.execute(sql, p)
            done += 1
            if done % batch == 0:
                print(f"    ⏳ 已写回 {done}/{n} ...")
    if hasattr(loader, 'commit'):
        loader.commit()
    print(f" ✅ TA3/TA5 重算完成，写回 {n} 行，耗时 {time.time() - t0:.1f} 秒。")
    return n


    # —— 体检：重算值 vs 库内存量非空值，防止一列两制 ——
    # 样例打印带出前 4 个交易日 TR（Di-4..Di 共 5 行）：
    # 多带一天是为了 TA5 窗口一起看，肉眼直接核对均值成不成立
    for new_col, old_col in [('TA3', 'TA3_db'), ('TA5', 'TA5_db')]:
        both = df[new_col].notna() & df[old_col].notna()
        diff = (df.loc[both, new_col] - df.loc[both, old_col]).abs()
        bad_mask = diff > 0.0011
        bad = int(bad_mask.sum())
        if bad:
            print(f" ❌ 体检失败: 重算 {new_col} 与存量不符 {bad} 处，样例（含前4日TR窗口）：")
            for i in diff.index[bad_mask][:6]:
                lo = max(0, i - 4)
                win = df.iloc[lo:i + 1][['代码', '日期', '换手率TR',
                                         'TA3', 'TA5', 'TA3_db', 'TA5_db']]
                print(win.to_string(index=False))
                print("    " + "-" * 60)
            raise SystemExit(1)
        print(f"    🩺 体检: {new_col} 与存量 {int(both.sum())} 个非空值一致")

    # —— 只写库内为 NULL 的格 ——
    mask3 = df['TA3_db'].isna() & df['TA3'].notna()
    mask5 = df['TA5_db'].isna() & df['TA5'].notna()
    print(f"    📊 待补: TA3 {int(mask3.sum())} 格, TA5 {int(mask5.sum())} 格")
    sel = mask3 | mask5
    todo = df[sel].copy()
    todo['w3'], todo['w5'] = mask3[sel], mask5[sel]
    if todo.empty:
        print(" ✅ TA3/TA5 补齐完成，共计 0 行。")
        return 0

    sql = ("UPDATE User_daily SET TA3 = COALESCE(%s, TA3), TA5 = COALESCE(%s, TA5) "
           "WHERE 日线ID = %s")
    params = [
        (round(v3, 3) if w3 else None,
         round(v5, 3) if w5 else None,
         int(id_))
        for v3, v5, id_, w3, w5
        in zip(todo['TA3'], todo['TA5'], todo['日线ID'], todo['w3'], todo['w5'])
    ]

    n, batch, done = len(params), 10000, 0
    if hasattr(loader, 'executemany'):
        for i in range(0, n, batch):
            loader.executemany(sql, params[i:i + batch])
            done = min(i + batch, n)
            print(f"    ⏳ 已写回 {done}/{n} ...")
    else:
        for p in params:
            loader.execute(sql, p)
            done += 1
            if done % batch == 0:
                print(f"    ⏳ 已写回 {done}/{n} ...")
    if hasattr(loader, 'commit'):
        loader.commit()
    print(f" ✅ TA3/TA5 补齐完成，共计 {n} 行，写回耗时 {time.time() - t0:.1f} 秒。")
    return n


def run_patch():
    print("🚀 开始执行 User_daily 宽表字段补丁...")
    start_time = time.time()
    batch_size = 10000
    total_updated = 0

    patches = {
        "CP": """UPDATE User_daily u SET u.CP = (SELECT ROUND(d.成交额 / NULLIF(d.成交量, 0), 4) FROM 日线 d WHERE d.日线ID = u.日线ID) WHERE u.CP IS NULL AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID) LIMIT %s""",
        "TP": """UPDATE User_daily u SET u.TP = (SELECT ROUND((d.最高 + d.最低 + d.收盘) / 3, 4) FROM 日线 d WHERE d.日线ID = u.日线ID) WHERE u.TP IS NULL AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID) LIMIT %s""",
        "盘后异动": """UPDATE User_daily u SET u.盘后异动 = (SELECT ROUND(IFNULL(d.盘后成交量, 0) / NULLIF(d.成交量 + IFNULL(d.盘后成交量, 0), 0), 2) FROM 日线 d WHERE d.日线ID = u.日线ID) WHERE u.盘后异动 IS NULL AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID) LIMIT %s"""
    }

    for field, sql in patches.items():
        print(f"🔄 正在补全字段: {field} ...")
        field_count = 0
        while True:
            try:
                updated = loader.execute(sql, (batch_size,))
                field_count += updated
                if updated == 0:
                    break
                print(f"    ⏳ 已补齐 {field_count} 行...")
            except Exception as e:
                print(f" ❌ 更新 {field} 时发生错误: {e}")
                break
        print(f" ✅ {field} 补齐完成，共计 {field_count} 行。")
        total_updated += field_count

    total_updated += patch_ta3_ta5()

    elapsed = time.time() - start_time
    print(f"🎉 补丁执行完毕！总更新行数: {total_updated}。耗时: {elapsed:.2f} 秒。")


if __name__ == "__main__":
    run_patch()
