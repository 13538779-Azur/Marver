import pandas as pd
import numpy as np
from infrastructure.core.loader import query

N_LIST = [15, 18, 21, 24, 27, 30]

rows = query("""
    SELECT code, d1_t02, d0x_t02, Cum_t01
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


def grade(x):
    if pd.isna(x): return None
    if x > 50: return 'S'
    if x > 30: return 'A'
    if x > 10: return 'B'
    return 'C'


recs = []
for _, r in rows.iterrows():
    df = grouped.get(r['code'])
    if df is None: continue
    m1 = df.index[df['日期'] == r['d1_t02']]
    m0 = df.index[df['日期'] == r['d0x_t02']]
    if not len(m1) or not len(m0): continue
    d1i, d0xi = int(m1[0]), int(m0[0])
    if d0xi - d1i < 3: continue

    start = max(0, d1i - 30)
    seg = df.iloc[start:d0xi+1].reset_index(drop=True)
    tr = seg['换手率TR']
    lo_in, hi_in = d1i - start, d0xi - start

    d2_idx = {}
    for n in N_LIST:
        ma = tr.rolling(n, min_periods=n).mean()
        for i in range(lo_in, hi_in + 1):
            v = ma.iloc[i]
            if pd.isna(v): continue
            after = ma.iloc[i:hi_in+1].dropna()
            if len(after) == 0: continue
            if (after >= v).all():
                d2_idx[n] = i
                break

    if len(d2_idx) < len(N_LIST): continue
    idxs = list(d2_idx.values())
    span = max(idxs) - min(idxs)
    recs.append({'code': r['code'], 'Cum': r['Cum_t01'], 'GE': grade(r['Cum_t01']),
                 'span': span})

res = pd.DataFrame(recs)
res.to_csv('data/d2_span.csv', index=False)
print(f"有效: {len(res)}")
print()
print("=== 按收益等级 ===")
print(f"{'等级':>4} {'样本':>5} {'平均跨度':>9} {'中位跨度':>9} {'跨度=0':>8} {'跨度<=5':>8}")
for g in ['S','A','B','C']:
    sub = res[res['GE']==g]
    if len(sub) == 0: continue
    n0 = (sub['span']==0).sum()
    n5 = (sub['span']<=5).sum()
    print(f"{g:>4} {len(sub):>5} {sub['span'].mean():>9.2f} {sub['span'].median():>9.1f} "
          f"{n0:>4}({n0/len(sub)*100:>4.1f}%) {n5:>4}({n5/len(sub)*100:>4.1f}%)")
print()
print("=== 全样本 ===")
print(res['span'].describe().round(2).to_string())
