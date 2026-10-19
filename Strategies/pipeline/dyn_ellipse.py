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

    # 从 D1 开始
    seg = df.iloc[d1i:d0xi+1].reset_index(drop=True)
    close = seg['收盘'].values
    tr    = seg['换手率TR'].values
    dates = seg['日期'].values
    close_d1 = close[0]

    # 滚动：从第 5 个交易日起（至少 5 个点才能画椭圆）
    for t in range(5, len(seg)):
        sub_close = close[1:t+1]     # 第 2 天到第 t 天
        sub_tr    = tr[1:t+1]
        prev_close = close[0:t]      # 前一天到第 t-1 天

        day_chg = (sub_close / prev_close - 1) * 100

        # 过滤 NaN
        mask = ~(np.isnan(sub_close) | np.isnan(prev_close) |
                 np.isnan(sub_tr) | np.isnan(day_chg))
        if mask.sum() < 5: continue

        sub_tr_v  = sub_tr[mask]
        day_chg_v = day_chg[mask]

        tr_med = np.median(sub_tr_v)
        if tr_med <= 0: continue

        n_days  = t   # D1 到 t 的天数
        close_t = close[t]
        if close_d1 == 0 or n_days == 0: continue
        avg_chg = (close_t / close_d1 - 1) * 100 / n_days
        if avg_chg == 0: continue

        X = sub_tr_v / tr_med
        Y = -(day_chg_v - avg_chg) / avg_chg

        ok = ~(np.isnan(X) | np.isnan(Y) | np.isinf(X) | np.isinf(Y))
        X, Y = X[ok], Y[ok]
        if len(X) < 5: continue

        cov = np.cov(X, Y)
        vals, vecs = np.linalg.eigh(cov)
        order = vals.argsort()[::-1]
        vals, vecs = vals[order], vecs[:, order]

        a = np.sqrt(vals[0])
        b = np.sqrt(vals[1])
        ax_vec = vecs[:, 0]
        theta  = np.degrees(np.arctan2(ax_vec[1], ax_vec[0]))

        all_rows.append({
            'code':      code,
            '日期':      dates[t],
            'n_days':    n_days,
            'tan_theta': np.tan(np.radians(theta)),
            'b_over_a':  b / a if a > 0 else None,
            'area':      np.pi * a * b,
            'Cum':       cum,
        })

out = pd.DataFrame(all_rows)
out.to_csv('data/dyn_ellipse_5.csv', index=False)
print(f'完成 {len(out)} 行')
print()
for code in CODES:
    sub = out[out['code'] == code]
    if len(sub) == 0: continue
    print(f'=== {code}  {len(sub)} 行  Cum={sub["Cum"].iloc[0]:.2f}% ===')
    print(sub[['日期','n_days','tan_theta','b_over_a','area']].head(5).to_string(index=False))
    print('  ...')
    print(sub[['日期','n_days','tan_theta','b_over_a','area']].tail(5).to_string(index=False))
    print()
