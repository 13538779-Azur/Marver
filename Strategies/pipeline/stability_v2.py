import pandas as pd
import numpy as np
from infrastructure.core.loader import query

X_LIST = [0, 5, 10, 12, 15, 18, 20, 22, 25, 28, 30, 35, 40, 50]

def run(cutoff_date, label):
    rows = query("""
        SELECT code, d1_t02, d0x_t02, Cum_t01
        FROM User_base
        WHERE d0x_t02 = %s
          AND Eva_t01 IN ('Sat','S_R')
          AND Eva_t02 IN ('X','A','B','C','D')
          AND d1_t02 IS NOT NULL
    """, (cutoff_date,), as_df=True)
    print(f"=== {label}  D0x={cutoff_date}  样本 {len(rows)} ===")
    if len(rows) == 0: return

    codes = rows['code'].tolist()
    ph = ','.join(['%s'] * len(codes))
    df_all = query(f"SELECT code, 日期, 换手率TR FROM User_daily WHERE code IN ({ph}) ORDER BY code, 日期",
                   tuple(codes), as_df=True)
    df_all['换手率TR'] = pd.to_numeric(df_all['换手率TR'], errors='coerce')
    grouped = {c: g.reset_index(drop=True) for c, g in df_all.groupby('code', sort=False)}

    series_list = []
    for _, r in rows.iterrows():
        df = grouped.get(r['code'])
        if df is None: continue
        m1 = df.index[df['日期'] == r['d1_t02']]
        m0 = df.index[df['日期'] == r['d0x_t02']]
        if not len(m1) or not len(m0): continue
        d1i, d0xi = int(m1[0]), int(m0[0])
        if d0xi - d1i < 5: continue
        tr = df.iloc[d1i:d0xi+1]['换手率TR'].dropna().values
        if len(tr) < 5: continue
        cum = r['Cum_t01']
        if pd.isna(cum): continue
        series_list.append((tr, cum))

    print(f"  有效 {len(series_list)}")
    print(f"  {'X%':>4} {'剩余CV均值':>12} {'相关系数':>10}")
    for X in X_LIST:
        cvs, cums = [], []
        for tr, cum in series_list:
            n = len(tr)
            keep_n = max(5, int(n * (1 - X/100)))
            sorted_tr = np.sort(tr)[:keep_n]
            m = sorted_tr.mean()
            if m <= 0: continue
            cv = sorted_tr.std() / m
            cvs.append(cv); cums.append(cum)
        if len(cvs) < 50:
            print(f"  {X:>4} {'--':>12} {'--':>10}")
            continue
        arr = pd.DataFrame({'cv': cvs, 'cum': cums})
        arr['cv'] = pd.to_numeric(arr['cv'], errors='coerce')
        arr['cum'] = pd.to_numeric(arr['cum'], errors='coerce')
        arr = arr.dropna()
        if len(arr) < 50:
            print(f"  {X:>4} {'--':>12} {'--':>10}")
            continue
        m_cv = arr['cv'].mean()
        c = arr['cv'].corr(arr['cum'])
        print(f"  {X:>4} {m_cv:>12.4f} {c:>10.4f}")
    print()

run('2026-06-29', '训练集')
run('2026-07-21', '验证集')
