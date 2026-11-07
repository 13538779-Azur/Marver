# -*- coding: utf-8 -*-
"""find_peak.py —— 在 [d0_idx, end_idx] 找 max(open, close) 最大的那天"""


def find_rally_peak(df, d0_idx, end_idx):
    """返回 (t_idx, peak_price)

    t_idx:     max(开盘, 收盘) 最大的那天
    peak_price: 该天的 max(开盘, 收盘)
    """
    seg = df.loc[d0_idx:end_idx]
    peak = seg[["开盘", "收盘"]].max(axis=1)
    t_idx = peak.idxmax()
    return t_idx, float(peak.loc[t_idx])