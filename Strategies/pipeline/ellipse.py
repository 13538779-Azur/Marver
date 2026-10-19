import numpy as np
import pandas as pd
from infrastructure.core.loader import query

rows = query(
    "SELECT code, d1_t02, d0x_t02, Cum_t01, Eva_t02 FROM User_base "
    "WHERE d1_t02 IS NOT NULL AND d0x_t02 IS NOT NULL",
    as_df=True,
)
print(f"待跑 {len(rows)} 支")

out = []
for _, r in rows.iterrows():
    code = r["code"]
    d1, d0x = r["d1_t02"], r["d0x_t02"]

    df = query(
        "SELECT 日期, 收盘, 换手率TR FROM User_daily "
        "WHERE code = %s ORDER BY 日期",
        (code,), as_df=True,
    )
    if len(df) == 0:
        continue
    df["收盘"] = pd.to_numeric(df["收盘"], errors="coerce")
    df["换手率TR"] = pd.to_numeric(df["换手率TR"], errors="coerce")

    m1 = df.index[df["日期"] == d1]
    m0 = df.index[df["日期"] == d0x]
    if not len(m1) or not len(m0):
        continue
    d1_idx = int(m1[0]); d0x_idx = int(m0[0])
    if d1_idx == 0 or d0x_idx <= d1_idx:
        continue

    seg = df.iloc[d1_idx - 1 : d0x_idx + 1].reset_index(drop=True)
    n = d0x_idx - d1_idx + 1
    i = n - 1

    close_d1 = float(df.iloc[d1_idx]["收盘"])
    close_d0x = float(df.iloc[d0x_idx]["收盘"])
    if close_d1 == 0 or i == 0:
        continue
    avg_chg = (close_d0x / close_d1 - 1) * 100 / i

    tr_med = float(df.iloc[d1_idx:d0x_idx + 1]["换手率TR"].median())
    if tr_med <= 0 or avg_chg == 0:
        continue

    X, Y = [], []
    for k in range(1, n + 1):
        tr = float(seg.iloc[k]["换手率TR"])
        c_now = float(seg.iloc[k]["收盘"])
        c_prev = float(seg.iloc[k-1]["收盘"])
        if pd.isna(tr) or pd.isna(c_now) or pd.isna(c_prev) or c_prev == 0:
            continue
        day_chg = (c_now / c_prev - 1) * 100
        X.append(tr / tr_med)
        Y.append(-(day_chg - avg_chg) / avg_chg)

    if len(X) < 3:
        continue
    X = np.array(X); Y = np.array(Y)

    cov = np.cov(X, Y)
    vals, vecs = np.linalg.eigh(cov)
    order = vals.argsort()[::-1]
    vals, vecs = vals[order], vecs[:, order]
    ax_vec = vecs[:, 0]
    theta = np.degrees(np.arctan2(ax_vec[1], ax_vec[0]))
    tan_theta = np.tan(np.radians(theta))

    cx, cy = float(np.mean(X)), float(np.mean(Y))

    row = {
        "code": code,
        "Cum_t01": float(r["Cum_t01"]) if pd.notna(r["Cum_t01"]) else None,
        "Eva_t02": r["Eva_t02"],
        "n": n,
        "cx": cx, "cy": cy,
        "angle_deg": theta,
        "tan_theta": tan_theta,
    }
    for ns in (1, 2):
        a = float(np.sqrt(vals[0]) * ns)
        b = float(np.sqrt(vals[1]) * ns)
        row[f"a_{ns}s"] = a
        row[f"b_{ns}s"] = b
        row[f"area_{ns}s"] = float(np.pi * a * b)
        row[f"ratio_{ns}s"] = a / b if b > 0 else None

    out.append(row)

res = pd.DataFrame(out)
res.to_csv("data/ellipse_all.csv", index=False)
print(f"完成 {len(res)} 支 → data/ellipse_all.csv")
print(res.head(10).to_string(index=False))
