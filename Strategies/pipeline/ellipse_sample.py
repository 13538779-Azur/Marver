import pandas as pd
import numpy as np
from infrastructure.core.loader import query

CODES  = ['601086','605179','600272','600721','600127']
N_LIST = [15, 18, 21, 24, 27, 30]

all_daily = []
all_summary = []

for code in CODES:
    meta = query("SELECT d1_t02, d0x_t02, Cum_t01 FROM User_base WHERE code = %s",
                 (code,), as_df=True)
    if len(meta) == 0: continue
    d1, d0x, cum = meta.iloc[0]['d1_t02'], meta.iloc[0]['d0x_t02'], meta.iloc[0]['Cum_t01']
    if d1 is None or d0x is None: continue

    df = query("SELECT 日期, 收盘, 换手率TR FROM User_daily WHERE code = %s ORDER BY 日期",
               (code,), as_df=True)
    df['收盘']     = pd.to_numeric(df['收盘'],     errors='coerce')
    df['换手率TR'] = pd.to_numeric(df['换手率TR'], errors='coerce')

    m1 = df.index[df['日期'] == d1]
    m0 = df.index[df['日期'] == d0x]
    if not len(m1) or not len(m0): continue
    d1i, d0xi = int(m1[0]), int(m0[0])

    # 往前多取 30 天供 rolling
    start = max(0, d1i - 30)
    seg = df.iloc[start:d0xi+1].reset_index(drop=True)
    tr    = seg['换手率TR']
    close = seg['收盘']

    seg['涨幅'] = (close / close.shift(1) - 1) * 100
    for n in N_LIST:
        seg[f'TA{n}'] = tr.rolling(n, min_periods=n).mean()

    # 每个 n 找 D2
    d2_dates = {}
    for n in N_LIST:
        ma = tr.rolling(n, min_periods=n).mean()
        lo_in, hi_in = d1i - start, d0xi - start
        for i in range(lo_in, hi_in + 1):
            v = ma.iloc[i]
            if pd.isna(v): continue
            after = ma.iloc[i:hi_in+1].dropna()
            if len(after) == 0: continue
            if (after >= v).all():
                d2_dates[n] = seg.loc[i, '日期']
                break

    # 只留 D1→D0x
    out = seg.iloc[d1i-start : d0xi-start+1].copy()
    out['code'] = code
    for n in N_LIST:
        out[f'D2_TA{n}'] = (out['日期'] == d2_dates.get(n)).astype(int)
    cols = ['code','日期','涨幅','换手率TR'] + [f'TA{n}' for n in N_LIST] + [f'D2_TA{n}' for n in N_LIST]
    out = out[cols].rename(columns={'换手率TR':'换手率'})
    all_daily.append(out)

    # 汇总
    tr_in   = df.iloc[d1i:d0xi+1]['换手率TR']
    c_d1    = df.iloc[d1i]['收盘']
    c_d0x   = df.iloc[d0xi]['收盘']
    n_days  = d0xi - d1i
    avg_chg = (c_d0x / c_d1 - 1) * 100 / n_days if n_days > 0 else None

    row = {
        'code': code,
        '换手率中位数': tr_in.median(),
        '换手率均值':   tr_in.mean(),
        '日均跌幅':     avg_chg,
        'Cum':         cum,
    }
    for n in N_LIST:
        row[f'D2_TA{n}'] = d2_dates.get(n)
    all_summary.append(row)

daily   = pd.concat(all_daily, ignore_index=True)
summary = pd.DataFrame(all_summary)

daily.to_csv('data/sample_daily.csv',   index=False)
summary.to_csv('data/sample_summary.csv', index=False)
print(f'daily:   {len(daily)} 行')
print(f'summary: {len(summary)} 行')
print()
print(summary.to_string(index=False))
