# -*- coding: utf-8 -*-
"""Step 03：主导高点指标 + 低点回撤指标 + 宏观求和"""
import numpy as np

def run(context):
    nodes = context.get("nodes", [])
    segments = context.get("segments", [])
    baseline = context.get("baseline", {})
    
    if not baseline:
        return context

    # 提取宏观求和事实 (算术和)
    up_returns = [s["segment_return"] for s in segments if s["segment_direction"] == "up"]
    down_returns = [s["segment_return"] for s in segments if s["segment_direction"] == "down"]
    
    context["macro_sums"] = {
        "total_gain": baseline["total_gain"],
        "up_sum": round(sum(up_returns), 2),
        "down_sum": round(sum(down_returns), 2) # 直接存负数
    }

    # ========== 1. 主导指标 (基于 segment_high) ==========
    d0_close = float(context["seg"].loc[0, 'close'])
    d0_date = str(context["seg"].loc[0, 'date'])
    
    high_points = [{"date": d0_date, "close": d0_close}]
    for n in nodes:
        if n["node_type"] == "segment_high":
            high_points.append({"date": n["date"], "close": n["close"]})
            
    high_returns = []
    for i in range(1, len(high_points)):
        ret = (high_points[i]["close"] / high_points[i-1]["close"] - 1) * 100
        high_returns.append(ret)
        
    up_metrics = {}
    if high_returns:
        total_high_gain = sum(high_returns)
        ratios = np.array(high_returns) / total_high_gain
        sorted_ratios = np.sort(ratios)[::-1]
        n_up = len(sorted_ratios)
        
        top1 = sorted_ratios[0] if n_up >= 1 else 0
        top3 = np.sum(sorted_ratios[:min(3, n_up)])
        top5 = np.sum(sorted_ratios[:min(5, n_up)])
        
        up_metrics = {
            "count": n_up,
            "top1_ratio": round(top1 * 100, 2),
            "top3_ratio": round(top3 * 100, 2),
            "top5_ratio": round(top5 * 100, 2),
            "top3_div_top1": round(top3 / top1 if top1 > 0 else 0, 4),
            "top5_div_top3": round(top5 / top3 if top3 > 0 else 0, 4)
        }
    context["up_metrics"] = up_metrics

    # ========== 2. 低点回撤指标 (直接用负数算，负负得正) ==========
    down_metrics = {}
    if down_returns:
        total_down = sum(down_returns) # 负数
        # 负数除以负数，得到的比例是正数
        ratios = np.array(down_returns) / total_down 
        sorted_ratios = np.sort(ratios)[::-1]
        n_down = len(sorted_ratios)
        
        top1 = sorted_ratios[0] if n_down >= 1 else 0
        top3 = np.sum(sorted_ratios[:min(3, n_down)])
        top5 = np.sum(sorted_ratios[:min(5, n_down)])
        
        down_metrics = {
            "count": n_down,
            "top1_ratio": round(top1 * 100, 2),
            "top3_ratio": round(top3 * 100, 2),
            "top5_ratio": round(top5 * 100, 2),
            "top3_div_top1": round(top3 / top1 if top1 > 0 else 0, 4),
            "top5_div_top3": round(top5 / top3 if top3 > 0 else 0, 4)
        }
    context["down_metrics"] = down_metrics
    
    return context
