# -*- coding: utf-8 -*-
"""standard_stats.py —— 纯分档函数"""

def standard_stats(value, bin_size_days):
    """单值分档：返回该值所在的档区间。"""
    bin_start = (value // bin_size_days) * bin_size_days
    return {"bin_start": int(bin_start), "bin_end": int(bin_start + bin_size_days)}
