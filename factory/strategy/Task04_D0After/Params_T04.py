# -*- coding: utf-8 -*-
"""Task4 · T4 D0后分析 —— 参数定义"""

PARAMS = {
    # ── 信号 A ──
    "a_chg":      {"value": 5.0, "dtype": "float",
                   "is_default": True, "desc": "A：涨幅阈值"},
    "a_ratio_lo": {"value": 0.8, "dtype": "float",
                   "is_default": True, "desc": "A：TR/TA5 下限"},
    "a_ratio_hi": {"value": 1.5, "dtype": "float",
                   "is_default": True, "desc": "A：TR/TA5 上限"},

    # ── 信号 B ──
    "b_chg_3d":   {"value": 7.5, "dtype": "float",
                   "is_default": True, "desc": "B：三日累积涨幅阈值"},
    "b_ratio_lo": {"value": 0.8, "dtype": "float",
                   "is_default": True, "desc": "B：TA3/TA5 下限"},
    "b_ratio_hi": {"value": 1.5, "dtype": "float",
                   "is_default": True, "desc": "B：TA3/TA5 上限"},
}


def get_params() -> dict:
    """返回 {键: 值} 的扁平 dict。"""
    return {k: v["value"] for k, v in PARAMS.items()}