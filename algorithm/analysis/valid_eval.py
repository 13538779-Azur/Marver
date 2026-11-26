# -*- coding: utf-8 -*-
"""valid_eval.py —— 4 阈值划 3 段：对抗 / 边缘 / 合理"""


def valid_eval(value, valid_def, params):
    """valid_def: {"rule": {"advers_min": key, "advers_max": key, "valid_min": key, "valid_max": key}}
    params:    {key: 数值}

    返回 {"value": value, "status": "adversarial"/"edge"/"valid"/"failed", "reason": str}
    """
    if value is None:
        return {"value": None, "status": "failed", "reason": "无数据"}

    r = valid_def["rule"]
    a_min = params.get(r["advers_min"])
    a_max = params.get(r["advers_max"])
    v_min = params.get(r["valid_min"])
    v_max = params.get(r["valid_max"])

    if a_min is not None and value < a_min:
        return {"value": value, "status": "adversarial", "reason": "低于对抗下限"}
    if a_max is not None and value > a_max:
        return {"value": value, "status": "adversarial", "reason": "高于对抗上限"}

    if v_min is not None and v_max is not None:
        if v_min <= value <= v_max:
            return {"value": value, "status": "valid", "reason": "合理区间"}
    elif v_min is not None:
        if value >= v_min:
            return {"value": value, "status": "valid", "reason": "合理区间"}
    elif v_max is not None:
        if value <= v_max:
            return {"value": value, "status": "valid", "reason": "合理区间"}

    return {"value": value, "status": "edge", "reason": "边缘区间"}

valid_eval.__contract__ = {
    "display_name": "有效区间判定",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"valid_def": "四阈值规则", "params": "阈值数值"},
    "emit": ["value", "status", "reason"],
    "depend_on": [],
    "rules": ["四阈值划三段：adversarial / edge / valid", "value 为 None 直接 failed"],
}
