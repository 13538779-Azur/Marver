import pandas as pd
import numpy as np
from infrastructure.core.loader import query

rows = query("""
    SELECT code, d1_t02, d0x_t02, Cum_t01, Eva_t02
    FROM User_base
    WHERE Eva_t01 IN ('Sat','S_R')
      AND Eva_t02 IN ('X','A','B','C','D')
      AND d1_t02 IS NOT NULL AND d0x_t02 IS NOT NULL
""", as_df=True)
print(f"样本: {len(rows)}")

codes = rows['code'].tolist()
ph = ','.join(['%s'] * len(codes))
df_all = query(f"SELECT code, 日期, 换手率TR FROM User_daily WHERE code IN ({ph}) ORDER BY code, 日期",
               tuple(codes), as_df=True)
df_all['换手率TR'] = pd.to_numeric(df_all['换手率TR'], errors='coerce')
grouped = {c: g.reset_index(drop=True) for c, g in df_all.groupby('code', sort=False)}

# 收集有效记录
records = []
for _, r in rows.iterrows():
    df = grouped.get(r['code'])
    if df is None: continue
    m1 = df.index[df['日期'] == r['d1_t02']]
    m0 = df.index[df['日期'] == r['d0x_t02']]
    if not len(m1) or not len(m0): continue
    d1i, d0xi = int(m1[0]), int(m0[0])
    if d0xi - d1i < 3: continue
    tr_med = df.iloc[d1i:d0xi+1]['换手率TR'].median()
    if pd.isna(tr_med) or tr_med <= 0: continue
    records.append({'df': df, 'd1i': d1i, 'd0xi': d0xi,
                    'tr_med': tr_med, 'Cum': r['Cum_t01']})
print(f"有效: {len(records)}")

N_LIST = list(range(15, 31))
TH_LIST = [0.8, 1.0, 1.2]

# 表1：低位比例均值 / 相关系数
print()
print("=== 低位天数占比：均值 / 与收益相关性 ===")
print(f"{'N':>4}", end="")
for TH in TH_LIST:
    print(f"     TH={TH:<4}        ", end="")
print()
for N in N_LIST:
    print(f"{N:>4}", end="")
    for TH in TH_LIST:
        lows, cums = [], []
        for rec in records:
            df = rec['df']
            d1i, d0xi = rec['d1i'], rec['d0xi']
            start = max(0, d1i - (N - 1))
            seg = df.iloc[start:d0xi+1].reset_index(drop=True)
            ma = seg['换手率TR'].rolling(N, min_periods=N).mean()
            lo, hi = d1i - start, d0xi - start
            ratio = (ma.iloc[lo:hi+1] / rec['tr_med']).dropna()
            if len(ratio) < 3: continue
            lows.append((ratio < TH).sum() / len(ratio))
            cums.append(rec['Cum'])
        if len(lows) < 10:
            print(f"     {'--':>9}       ", end="")
            continue
        arr = pd.DataFrame({'low': lows, 'cum': cums}).dropna()
        if len(arr) < 10:
            print(f"     {'--':>9}       ", end="")
            continue
        m = arr['low'].mean()
        c = arr['low'].corr(arr['cum'])
        print(f"   {m:.3f}/{c:>5.2f}      ", end="")
    print()
