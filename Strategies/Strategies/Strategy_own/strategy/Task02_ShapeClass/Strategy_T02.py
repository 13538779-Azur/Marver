# -*- coding: utf-8 -*-
"""Task02 · T02 形态分类 —— 策略定义 + 算法 + 判定"""

import numpy as np
import pandas as pd

from strategy.common.feature_code import score_to_code


# ============================================================
# 定义
# ============================================================

CLASSIFY_ORDER = ["Uncert", "S", "A", "B", "C", "Rule_mis"]


# ============================================================
# 算法
# ============================================================

def _to_date(v):
    if v is None:
        return None
    if isinstance(v, str):
        return pd.to_datetime(v).date()
    if hasattr(v, "date") and not hasattr(v, "hour"):
        return v
    if hasattr(v, "date"):
        return v.date()
    return v


def find_d0x(df, win_lo, win_hi, n_back):
    """numpy 版。

    条件 1：区间 [win_lo, win_hi] 内最低价日（并列取更早）
    条件 2：Di 最低 < 前 n_back 日最低
    """
    if df is None or len(df) == 0:
        return None

    dates = pd.to_datetime(df["日期"])
    lows = df["最低"].values.astype(float)

    lo = pd.Timestamp(_to_date(win_lo))
    if win_hi in (None, "END", "latest"):
        hi = dates.max()
    else:
        hi = pd.Timestamp(_to_date(win_hi))

    mask = (dates >= lo) & (dates <= hi)
    if not mask.any():
        return None

    idxs = np.flatnonzero(mask.values)
    sub_lows = lows[idxs]
    min_val = np.nanmin(sub_lows)
    first_min_pos = int(np.argmax(sub_lows == min_val))
    d0x_idx = int(idxs[first_min_pos])
    
    di_low = lows[d0x_idx]
    start_back = d0x_idx - n_back
    if start_back < 0:
        return None
    back = lows[start_back:d0x_idx]
    back = back[~np.isnan(back)]
    if len(back) < n_back:
        return None
    if not (di_low < back.min()):
        return None

    return d0x_idx


def find_d1(df, d0x_idx):
    """从 D0x 逆序往前，第一个 MA60[i] >= MA60[i-1] 的日子。"""
    if d0x_idx is None or d0x_idx < 1:
        return None
    ma = df["MA60"].values.astype(float)
    for i in range(d0x_idx, 0, -1):
        v_c = ma[i]
        v_e = ma[i - 1]
        if np.isnan(v_c) or np.isnan(v_e):
            continue
        if v_c >= v_e:
            return i
    return None


# ============================================================
# 判定
# ============================================================

def classify_n(n, p):
    """按区间天数 n（含起止）分档。

    n >= n_U       →  X
    n_A <= n < n_U →  A
    n_B <= n < n_A →  B
    n_C <= n < n_B →  C
    n_D <= n < n_C →  D
    n < n_D        →  E
    """
    if n is None:
        return "ALT"
    if n >= p["n_U"]:
        return "X"
    if n >= p["n_A"]:
        return "A"
    if n >= p["n_B"]:
        return "B"
    if n >= p["n_C"]:
        return "C"
    if n >= p["n_D"]:
        return "D"
    return "E"

def evaluate(df, p):
    """对一只股打标签。

    返回 (label, n, d0x_idx, d1_idx)

    判定流程：
      ① find_d0x → 无 → ALT
      ② 正常分类

    n = d0x_idx - d1_idx + 1，含起止；原 i = n - 1。
    """
    d0x_idx = find_d0x(df, p["d0x_win_lo"], p["d0x_win_hi"], p["n_back"])
    if d0x_idx is None:
        return "ALT", None, None, None

    d1_idx = find_d1(df, d0x_idx)
    n = d0x_idx - d1_idx + 1

    return classify_n(n, p), n, d0x_idx, d1_idx


# ============================================================
# 特征编码
# ============================================================

def build_feature_code(label, r_ma20lt60):
    """拼特征编码。

    第 1 位：Eva_t02 标签字母（X/A/B/C/D/E）
    第 2 位：R_ma20lt60 分档（0~9）

    ALT 是另一种形态，直接返回 "ALT"，不带第 2 位。
    """
    if label == "ALT":
        return "ALT"
    if r_ma20lt60 is None:
        return label + "-"
    return label + str(score_to_code(float(r_ma20lt60)))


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