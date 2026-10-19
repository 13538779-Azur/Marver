# -*- coding: utf-8 -*-
"""Task01 · T01 初选 —— 参数声明 + 默认值

规则：
  实际值从 params 表读（按 profile=T01）
  库里没有 → 用本文件的默认值

  公共阈值（eva_S 等）在 params_com，不在这里。
"""

PARAMS = {
    # ── 起点窗口（用户输入）──
    "w_dstart_lo": {"value": "2026-06-29", "dtype": "date",
                    "desc": "起点窗口下限"},
    "w_dstart_hi": {"value": "2026-07-31", "dtype": "date",
                    "desc": "起点窗口上限"},

    # ── C1 股本 ──
    "c1_lo":         {"value": 0.20, "dtype": "float", "desc": "C1 下限"},
    "c1_lo_open":    {"value": "close", "dtype": "str", "desc": "C1 下限开闭"},
    "c1_ok_lo":      {"value": 2.0,  "dtype": "float", "desc": "C1 合理下限"},
    "c1_ok_lo_open": {"value": "close", "dtype": "str", "desc": "C1 合理下限开闭"},
    "c1_ok_hi":      {"value": 12.0, "dtype": "float", "desc": "C1 合理上限"},
    "c1_ok_hi_open": {"value": "open",  "dtype": "str", "desc": "C1 合理上限开闭"},
    "c1_hi":         {"value": 24.0, "dtype": "float", "desc": "C1 上限"},
    "c1_hi_open":    {"value": "open",  "dtype": "str", "desc": "C1 上限开闭"},

    # ── C2 价格 ──
    "c2_lo":         {"value": 1.2,  "dtype": "float", "desc": "C2 下限"},
    "c2_lo_open":    {"value": "close", "dtype": "str", "desc": "C2 下限开闭"},
    "c2_ok_lo":      {"value": 2.5,  "dtype": "float", "desc": "C2 合理下限"},
    "c2_ok_lo_open": {"value": "open",  "dtype": "str", "desc": "C2 合理下限开闭"},
    "c2_ok_hi":      {"value": 25.0, "dtype": "float", "desc": "C2 合理上限"},
    "c2_ok_hi_open": {"value": "open",  "dtype": "str", "desc": "C2 合理上限开闭"},
    "c2_hi":         {"value": 35.0, "dtype": "float", "desc": "C2 上限"},
    "c2_hi_open":    {"value": "open",  "dtype": "str", "desc": "C2 上限开闭"},

    # ── C3 市值 ──
    "c3_lo":         {"value": 7.5,  "dtype": "float", "desc": "C3 下限"},
    "c3_lo_open":    {"value": "close", "dtype": "str", "desc": "C3 下限开闭"},
    "c3_ok_hi":      {"value": 60.0, "dtype": "float", "desc": "C3 合理上限"},
    "c3_ok_hi_open": {"value": "open",  "dtype": "str", "desc": "C3 合理上限开闭"},
    "c3_r2_hi":      {"value": 120.0,"dtype": "float", "desc": "C3 R2 上限"},
    "c3_r2_hi_open": {"value": "open",  "dtype": "str", "desc": "C3 R2 上限开闭"},
    "c3_r3_hi":      {"value": 240.0,"dtype": "float", "desc": "C3 R3 上限"},
    "c3_r3_hi_open": {"value": "open",  "dtype": "str", "desc": "C3 R3 上限开闭"},
}


def get_params(profile=None):
    """读参数：库优先，缺的用默认值。

    profile：如 "T01"；None → 全用默认值
    """
    defaults = {k: v["value"] for k, v in PARAMS.items()}
    if not profile:
        return defaults

    try:
        from infrastructure.core.loader import load_params
        db = load_params(profile)
        if db:
            defaults.update(db)
    except Exception:
        pass
    return defaults