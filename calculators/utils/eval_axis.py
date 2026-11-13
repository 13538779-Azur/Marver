# -*- coding: utf-8 -*-
"""evaluator/core.py —— 全局纯评价函数"""

def _calc_eval_axis(value, min_limit, max_limit, ref_low, ref_high):
    """计算数轴的状态与区间"""
    if value is None: return {"value": 0, "status": "failed", "reason": "无数据"}
    
    if min_limit is not None and value < float(min_limit):
        return {"value": value, "status": "failed", "reason": "超下限"}
    if max_limit is not None and value > float(max_limit):
        return {"value": value, "status": "failed", "reason": "超上限"}
        
    if ref_low is not None and ref_high is not None:
        if float(ref_low) <= value <= float(ref_high):
            return {"value": value, "status": "passed", "reason": "合理区间"}
    elif ref_low is not None:
        if value >= float(ref_low):
            return {"value": value, "status": "passed", "reason": "合理区间"}
    elif ref_high is not None:
        if value <= float(ref_high):
            return {"value": value, "status": "passed", "reason": "合理区间"}
            
    return {"value": value, "status": "relaxed", "reason": "边缘值"}
