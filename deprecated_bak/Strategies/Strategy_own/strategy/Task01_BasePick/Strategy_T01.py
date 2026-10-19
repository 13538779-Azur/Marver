# -*- coding: utf-8 -*-
"""Task1 · T1 初选 —— 策略定义 + 算法 + 判定"""

import pandas as pd


# ============================================================
# 定义
# ============================================================

CLASSIFY_ORDER = ["XS", "Sat", "S_R", "M", "L", "XL"]


# ============================================================
# 算法
# ============================================================

def _in_range(val, lo, lo_open, hi, hi_open):
    """判断 val 是否在 [lo, hi] 内。lo/hi 为 None → 该端不限制。"""
    if val is None:
        return False
    if lo is not None:
        if lo_open == "open":
            if not (val > lo):
                return False
        else:
            if not (val >= lo):
                return False
    if hi is not None:
        if hi_open == "open":
            if not (val < hi):
                return False
        else:
            if not (val <= hi):
                return False
    return True


# ============================================================
# 判定
# ============================================================

def classify_one(share, price, mkt_cap, p):
    """判定标签：XS / Sat / S_R / M / L / XL"""
    if share is None or price is None or mkt_cap is None:
        return "XS"

    # ── 硬边界（任一低于下限 → XS）──
    if not _in_range(share, p["c1_lo"], p["c1_lo_open"],
                            p["c1_hi"], p["c1_hi_open"]):
        # 判断低于还是高于
        if share < p["c1_lo"]:
            return "XS"
        return "XL"
    if not _in_range(price, p["c2_lo"], p["c2_lo_open"],
                            p["c2_hi"], p["c2_hi_open"]):
        if price < p["c2_lo"]:
            return "XS"
        return "XL"
    if not _in_range(mkt_cap, p["c3_lo"], p["c3_lo_open"],
                              p["c3_r3_hi"], p["c3_r3_hi_open"]):
        if mkt_cap < p["c3_lo"]:
            return "XS"
        return "XL"

    # ── 按 C3 分档 ──
    if mkt_cap < p["c3_ok_hi"]:
        c1_ok = _in_range(share, p["c1_ok_lo"], p["c1_ok_lo_open"],
                                 p["c1_ok_hi"], p["c1_ok_hi_open"])
        c2_ok = _in_range(price, p["c2_ok_lo"], p["c2_ok_lo_open"],
                                 p["c2_ok_hi"], p["c2_ok_hi_open"])
        if c1_ok and c2_ok:
            return "Sat"
        return "S_R"

    if mkt_cap < p["c3_r2_hi"]:
        return "M"

    return "L"


def evaluate(row, p):
    """对一只股打标签。"""
    share   = row.get("share")
    price   = row.get("close_D_start_t01")
    mkt_cap = row.get("mkt_cap")

    if share is None or price is None or mkt_cap is None:
        return "XS"

    return classify_one(share, price, mkt_cap, p)