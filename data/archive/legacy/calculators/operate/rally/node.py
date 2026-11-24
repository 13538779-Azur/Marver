# -*- coding: utf-8 -*-
from infra.contracts.registry import register_calc
from calculators.operate.rally.rally_shape import extract_rally_shape

@register_calc(
    name="calc_rally_shape",
    display_name="主升浪形态与骨架",
    category={"type": "function", "kind": "classify", "group": "rally"},
    inputs=["df", "d0_idx", "d5_idx"],
    outputs=["rally_total_gain", "rally_peak_count", "rally_trend_break_date", "rally_structure"]
)
def calc_rally_shape(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    d5_idx = context.get("d5_idx")
    
    if df is None or d0_idx is None or d5_idx is None:
        return {"rally_pattern": "数据缺失"}
        
    res = extract_rally_shape(df, d0_idx, d5_idx)
    if not res:
        return {"rally_pattern": "无有效数据"}
        
    return {
        "rally_total_gain": res["total_gain"],
        "rally_peak_count": res["peak_count"],
        "rally_trend_break_date": res["trend_break_date"],
        "rally_structure": res["structure"]
    }
