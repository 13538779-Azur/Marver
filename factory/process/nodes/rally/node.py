# -*- coding: utf-8 -*-
from infra.contracts.registry import register_calc
from factory.process.nodes.rally.rally_shape import extract_rally_shape

@register_calc(
    name="calc_rally_shape",
    display_name="主升浪形态与鱼尾识别",
    category="形态分类",
    inputs=["df", "d0_idx", "d5_idx"],
    outputs=["rally_pattern", "main_wave_gain", "main_wave_end_date", "has_fish_tail", "fish_tail_close"]
)
def node_calc_rally_shape(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    d5_idx = context.get("d5_idx")
    
    if df is None or d0_idx is None or d5_idx is None:
        return {"rally_pattern": "数据缺失"}
        
    res = extract_rally_shape(df, d0_idx, d5_idx)
    if not res:
        return {"rally_pattern": "无有效数据"}
        
    return {
        "rally_pattern": res["pattern"],
        "main_wave_gain": res["gain"],
        "main_wave_end_date": res["end_date"],
        "has_fish_tail": res["fish_tail_close"] is not None,
        "fish_tail_close": res["fish_tail_close"]
    }
