# -*- coding: utf-8 -*-
"""Task3 · T3 D0前分析 —— 策略定义 + 算法 + 判定"""

import pandas as pd


# ============================================================
# 算法 · 区间交易日数
# ============================================================

def calc_n_t02(d1_idx, d0x_idx):
    """[D1, D0x] 区间内交易日数（含起止）。"""
    if d1_idx is None or d0x_idx is None:
        return None
    return d0x_idx - d1_idx + 1


# ============================================================
# 算法 · 阶段划分
# ============================================================

def divide_stages(d1_idx, d2_idx, d0x_idx, n):
    """用 D1 / D2 / D0x 划分阶段。

    PD0 = [D1, D0x]
    PD2 = [D2-(n-1), D2]
    PD1 = [D1, D2-n]
    PD3 = [D2+1, D0x]
    异常：D2 - D1 < n-1 时，PD1 = None，n_new = D2 - D1 + 1，PD2 = n_new
    """
    d1_d2_gap = d2_idx - d1_idx

    is_abnormal = d1_d2_gap < (n - 1)
    if is_abnormal:
        n_new = d1_d2_gap + 1
        pd1   = None
        pd2   = n_new
    else:
        n_new = None
        pd2   = n
        pd1   = d1_d2_gap - (n - 1)

    pd0 = d0x_idx - d1_idx + 1
    pd3_start = d2_idx + 1
    pd3 = (d0x_idx - pd3_start + 1) if pd3_start <= d0x_idx else 0

    return {
        "pd0": pd0,
        "pd1": pd1,
        "pd2": pd2,
        "pd3": pd3,
        "n_new": n_new,
        "is_abnormal": is_abnormal,
    }

# ============================================================
# 算法 · MA20 < MA60 天数
# ============================================================

def calc_ma20lt60(df, d1_idx, d0x_idx):
    """算 [D1, D0x] 内 MA20 < MA60 的天数和比例（%）。

    返回 (天数, 比例)。数据不足 → (None, None)。
    """
    seg = df.iloc[d1_idx:d0x_idx + 1]
    n_total = len(seg)
    if n_total == 0:
        return None, None
    mask = seg["MA20"] < seg["MA60"]
    n_lt = int(mask.sum())
    return n_lt, round(n_lt / n_total * 100, 2)
