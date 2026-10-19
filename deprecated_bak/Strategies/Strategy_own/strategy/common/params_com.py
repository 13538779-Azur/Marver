# -*- coding: utf-8 -*-
"""公共参数：通用评价标准的阈值 / 分段点

跨步骤共用。步骤专有参数放各 Params_T0n.py。
"""

PARAMS_COM = {
    # ── 累计涨幅评价阈值 ──
    "eva_S":      {"value": 75.0, "dtype": "float", "desc": "S 下限"},
    "eva_S_open": {"value": "open", "dtype": "str",   "desc": "S 开闭"},
    "eva_A":      {"value": 50.0, "dtype": "float", "desc": "A 下限"},
    "eva_A_open": {"value": "open", "dtype": "str",   "desc": "A 开闭"},
    "eva_B":      {"value": 25.0, "dtype": "float", "desc": "B 下限"},
    "eva_B_open": {"value": "open", "dtype": "str",   "desc": "B 开闭"},
    "eva_C":      {"value": 0.0,  "dtype": "float", "desc": "C 下限"},
    "eva_C_open": {"value": "open", "dtype": "str",   "desc": "C 开闭"},
}


def get_ge_params(profile=None):
    """读 GE 通用参数：库优先，缺的用默认值。

    profile：如 "GE"；None → 全用默认值
    """
    defaults = {k: v["value"] for k, v in PARAMS_COM.items()}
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
