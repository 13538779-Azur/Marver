# -*- coding: utf-8 -*-
"""classify_kline.py —— K线几何特征状态提取器（从高到低匹配）"""

def get_body_state(body_pct: float, th: dict) -> str:
    if body_pct > th['th_body_66']: return "dominant"
    if body_pct > th['th_body_50']: return "clear"
    if body_pct > th['th_body_33']: return "slightly_weak"
    if body_pct > th['th_body_5']:  return "weak"
    if body_pct > th['th_body_zero']: return "negligible"
    return "zero"

def get_shadow_ratio_state(upper_pct: float, lower_pct: float, th: dict) -> str:
    """只有在上下影线都 > 0 时，才计算这个比值"""
    if lower_pct == 0: return "upper_only"
    if upper_pct == 0: return "lower_only"
    
    ratio = upper_pct / lower_pct
    # 从大到小匹配
    if ratio >= th['th_ratio_2']: return "extreme_upper"
    if ratio >= th['th_ratio_1_25']: return "heavy_upper"
    if ratio <= th['th_ratio_0_5']: return "extreme_lower"
    if ratio <= th['th_ratio_0_8']: return "heavy_lower"
    return "balanced"

def extract_kline_features(body_pct: float, upper_pct: float, lower_pct: float, th: dict) -> dict:
    if body_pct == 0 and upper_pct == 0 and lower_pct == 0:
        return {"kline_type": "flat", "body_state": "zero", "shadow_state": "none"}

    b_state = get_body_state(body_pct, th)
    s_state = get_shadow_ratio_state(upper_pct, lower_pct, th)

    return {
        "kline_type": "normal",
        "body_state": b_state,
        "shadow_state": s_state
    }
