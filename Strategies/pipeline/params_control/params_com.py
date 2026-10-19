# -*- coding: utf-8 -*-
"""公共参数：全局统一评价标准（带默认值与描述）"""

PARAMS_COM = {
    # ── 1. 阶段收益标准 ──
    "stage_S":          {"value": 50.0, "dtype": "float", "desc": "S 下限 (%)"},
    "stage_A":          {"value": 30.0, "dtype": "float", "desc": "A 下限 (%)"},
    "stage_B":          {"value": 10.0, "dtype": "float", "desc": "B 下限 (%)"},
    "stage_C":          {"value": 0.0,  "dtype": "float", "desc": "C 下限 (%)"},

    # ── 2. 微观标签标准 (新增) ──
    "micro_window":     {"value": 1,    "dtype": "int",   "desc": "预测未来天数"},
    "micro_up_th":      {"value": 0.5,  "dtype": "float", "desc": "正类涨幅阈值 (%)"},
    "micro_dn_th":      {"value": -0.5, "dtype": "float", "desc": "负类跌幅阈值 (%)"},
}

def get_ge_params(profile=None):
    """读 GE 通用参数：库优先，缺的用默认值。"""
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
