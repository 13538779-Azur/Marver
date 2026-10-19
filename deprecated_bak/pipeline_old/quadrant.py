import pandas as pd
import numpy as np
from infrastructure.core.loader import query

rows = query("""
    SELECT code, d1_t02, d0x_t02, n_t02, Cum_t01
    FROM User_base
    WHERE Eva_t01 IN ('Sat','S_R')
      AND Eva_t02 IN ('X','A','B','C','D')
      AND d1_t02 IS NOT NULL AND d0x_t02 IS NOT NULL
""", as_df=True)
print(f"样本 {len(rows)}")

codes = rows['code'].tolist()
ph = ','.join(['%s'] * len(codes))
df_all = query(f"SELECT code, 日期, 换手率TR FROM User_daily WHERE code IN ({ph}) ORDER BY code, 日期",
               tuple(codes), as_df=True)
df_all['换手率TR'] = pd.to_numeric(df_all['换手率TR'], errors='coerce')
grouped = {c: g.reset_index(drop=True) for c, g in df_all.groupby('code', sort=False)}


def find_d2(tr_series, d1_idx, d0x_idx, n):
    ma = tr_series.rolling(n, min_periods=n).mean()
    for i in range(d1_idx, d0x_idx + 1):
        v = ma.iloc[i]
        if pd.isna(v): continue
        after = ma.iloc[i:d0x_idx + 1].dropna()
        if len(after) == 0: continue
        if (after >= v).all():
            return i
    return None


def cv(arr):
    a = np.array(arr, dtype=float)
    a = a[~np.isnan(a)]
    if len(a) < 2: return None
    m = a.mean()
    if m <= 0: return None
    return float(np.std(a, ddof=0) / m)


out = []
for _, r in rows.iterrows():
    df = grouped.get(r['code'])
    if df is None: continue
    m1 = df.index[df['日期'] == r['d1_t02']]
    m0 = df.index[df['日期'] == r['d0x_t02']]
    if not len(m1) or not len(m0): continue
    d1i, d0xi = int(m1[0]), int(m0[0])
    if d0xi - d1i < 5: continue

    n = 15 if r['n_t02'] < 60 else 20
    tr = df['换手率TR']
    start = max(0, d1i - (n - 1))
    tr_seg = tr.iloc[start:d0xi + 1].reset_index(drop=True)
    d1i_seg = d1i - start
    d0xi_seg = d0xi - start

    d2i_seg = find_d2(tr_seg, d1i_seg, d0xi_seg, n)
    if d2i_seg is None: continue

    pd2_start = max(d2i_seg - n + 1, d1i_seg)
    cv1 = cv(tr_seg.iloc[d1i_seg:pd2_start])
    cv2 = cv(tr_seg.iloc[pd2_start:d2i_seg + 1])
    cv3 = cv(tr_seg.iloc[d2i_seg + 1:d0xi_seg + 1])

    if cv1 is None or cv2 is None or cv1 == 0: continue
    X = cv2 / cv1
    Y = cv3 / cv2 if (cv3 is not None and cv2 > 0) else None

    out.append({'code': r['code'], 'Cum': r['Cum_t01'],
                'CV1': cv1, 'CV2': cv2, 'CV3': cv3,
                'X': X, 'Y': Y})

df_out = pd.DataFrame(out)
print(f"完成 {len(df_out)}")
print()

def classify(row):
    x, y = row['X'], row['Y']
    if y is None or pd.isna(y): return '无CV3'
    if x < 0.8 and y < 1.2: return '缩量平稳'
    if x < 0.8 and y >= 1.2: return '缩量震荡'
    if x >= 0.8 and y < 1.2: return '放量平稳'
    return '放量震荡'

df_out['类型'] = df_out.apply(classify, axis=1)
print('=== 分类分布 ===')
print(df_out['类型'].value_counts().to_string())
print()

def grade(x):
    if pd.isna(x): return None
    if x > 50: return 'S'
    if x > 30: return 'A'
    if x > 10: return 'B'
    return 'C'

df_out['GE'] = df_out['Cum'].apply(grade)
print('=== 各类 SA 占比 ===')
for t in ['缩量平稳', '缩量震荡', '放量平稳', '放量震荡', '无CV3']:
    sub = df_out[df_out['类型'] == t]
    if len(sub) == 0: continue
    sa = (sub['GE'].isin(['S','A'])).sum()
    print(f'{t:<8} {len(sub):>4} 支  SA {sa:>4}  {sa/len(sub)*100:>5.1f}%')

df_out.to_csv('data/quadrant.csv', index=False)
print()
print('已写 data/quadrant.csv')
