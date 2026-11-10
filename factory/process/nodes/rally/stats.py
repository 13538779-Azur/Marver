# -*- coding: utf-8 -*-
"""stats.py —— 累积涨幅、上涨天数、日均涨幅"""
from factory.process.nodes.calculators.rally.find_peak import find_rally_peak


def calc_rally_stats(df, d0_idx, end_idx):
    """返回 {"t_idx", "gain", "days", "daily_avg"}

    gain:      累积涨幅（%），peak / close[d0] - 1
    days:      t_idx - d0_idx
    daily_avg: gain / days（%）
    """
    start = float(df.loc[d0_idx, "close"])
    t_idx, peak = find_rally_peak(df, d0_idx, end_idx)
    days = int(t_idx - d0_idx)
    gain = (peak / start - 1) * 100
    daily_avg = gain / days if days > 0 else 0.0
    return {
        "t_idx": t_idx,
        "gain": round(gain, 2),
        "days": days,
        "daily_avg": round(daily_avg, 2),
    }