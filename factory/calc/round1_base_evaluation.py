# -*- coding: utf-8 -*-
"""
round1_base_evaluation.py —— Round 1 基础评估
职责：计算流通股本、阶段低价、流通市值，并判断数值区间。
"""
import pandas as pd

def get_zone(val, min_core, min_edge, max_core, max_edge):
    """判断数值属于 main / edge / adversarial"""
    if val is None: return "adversarial"
    if val < min_edge or val > max_edge: return "adversarial"
    if val < min_core or val > max_core: return "edge"
    return "main"

def evaluate_basic(df: pd.DataFrame, d0x_idx: int, share_cap: float) -> dict:
    """计算基础指标：流通股本、阶段低价、流通市值"""
    results = {}
    results["share_cap_value"] = round(share_cap, 2)
    if d0x_idx is not None and d0x_idx < len(df):
        results["stage_low_value"] = round(float(df.loc[d0x_idx, '最低']), 2)
        d0x_close = float(df.loc[d0x_idx, '收盘'])
    else:
        results["stage_low_value"] = 0.0
        d0x_close = 0.0
    results["mkt_cap_value"] = round(share_cap * d0x_close, 2)
    return results
