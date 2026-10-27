# -*- coding: utf-8 -*-
"""
round1_base_evaluation.py —— Round 1 基础评估
职责：计算流通股本、阶段低价、流通市值，并判断数值区间。
"""
import pandas as pd
from factory.calc.registry import register_operator

def get_zone(val, min_core, min_edge, max_core, max_edge):
    """判断数值属于 main / edge / adversarial"""
    if val is None: return "adversarial"
    if val < min_edge or val > max_edge: return "adversarial"
    if val < min_core or val > max_core: return "edge"
    return "main"

@register_operator("calc_basic_metrics")
def calc_basic_metrics(context: dict, params: dict) -> dict:
    """
    统一签名：从 context 拿原料，从 params 拿配置，结果塞回 features。
    """
    df = context.get("df")
    d0x_idx = context.get("D0x_idx")
    share_cap = context.get("share_cap", 0.0)
    
    results = {}
    results["share_cap_value"] = round(share_cap, 2)
    if d0x_idx is not None and d0x_idx < len(df):
        results["stage_low_value"] = round(float(df.loc[d0x_idx, '最低']), 2)
        d0x_close = float(df.loc[d0x_idx, '收盘'])
    else:
        results["stage_low_value"] = 0.0
        d0x_close = 0.0
    results["mkt_cap_value"] = round(share_cap * d0x_close, 2)
    
    # 统一返回结构：只有 features 容器
    return {"features": results}
