import pandas as pd
import numpy as np
from infrastructure.core.loader import query

CODES = ['601086','605179','600272','600721','600127']

all_rows = []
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

    seg = df.iloc[d1i:d0xi+1].reset_index(drop=True)
    close = seg['收盘'].values
    tr    = seg['换手率TR'].values
    dates = seg['日期'].values
    close_d1 = close[0]

    for t in range(5, len(seg)):
        sub_close  = close[1:t+1]
        sub_tr     = tr[1:t+1]
        prev_close = close[0:t]
        day_chg = (sub_close / prev_close - 1) * 100
        mask = ~(np.isnan(sub_close) | np.isnan(prev_close) |
                 np.isnan(sub_tr) | np.isnan(day_chg))
        if mask.sum() < 5: continue
        sub_tr_v  = sub_tr[mask]
        day_chg_v = day_chg[mask]
        tr_med = np.median(sub_tr_v)
        if tr_med <= 0: continue
        n_days  = t
        close_t = close[t]
        if close_d1 == 0 or n_days == 0: continue
        avg_chg = (close_t / close_d1 - 1) * 100 / n_days
        if avg_chg == 0: continue
        X = sub_tr_v / tr_med
        Y = -(day_chg_v - avg_chg) / avg_chg
        ok = ~(np.isnan(X) | np.isnan(Y) | np.isinf(X) | np.isinf(Y))
        X, Y = X[ok], Y[ok]
        if len(X) < 5: continue
        corr = float(np.corrcoef(X, Y)[0, 1])
        all_rows.append({
            'code': code, '日期': dates[t], 'n_days': n_days,
            'xy_corr': round(corr, 4), 'Cum': cum,
        })

out = pd.DataFrame(all_rows)
out.to_csv('data/xy_corr_5.csv', index=False)
print(f'完成 {len(out)} 行')
print()
for code in CODES:
    sub = out[out['code'] == code]
    if len(sub) == 0: continue
    print(f'=== {code}  {len(sub)} 行  Cum={sub["Cum"].iloc[0]:.2f}% ===')
    print(f"  首 5: {sub['xy_corr'].head(5).tolist()}")
    print(f"  尾 5: {sub['xy_corr'].tail(5).tolist()}")
    print(f"  均值 {sub['xy_corr'].mean():.3f}  标准差 {sub['xy_corr'].std():.3f}  范围 [{sub['xy_corr'].min():.3f}, {sub['xy_corr'].max():.3f}]")
    print()
