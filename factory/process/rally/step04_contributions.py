# -*- coding: utf-8 -*-
"""Step 04：计算 TopN 占比与接力指标"""
import numpy as np
def run(context):
    wave_segments = context.get("wave_segments", [])
    total_wave_gain = context.get("total_wave_gain", 0.0)
    if not wave_segments or total_wave_gain == 0:
        context["metrics"] = {}
        return context
    ratios = np.array([s['gain'] for s in wave_segments]) / total_wave_gain
    sorted_ratios = np.sort(ratios)[::-1]
    n = len(sorted_ratios)
    top1 = sorted_ratios[0]
    top3 = np.sum(sorted_ratios[:min(3, n)])
    top5 = np.sum(sorted_ratios[:min(5, n)])
    context["metrics"] = {
        "num_segments": n,
        "top1": round(top1 * 100, 2),
        "top3": round(top3 * 100, 2),
        "top5": round(top5 * 100, 2),
        "top3_div_top1": round(top3 / top1 if top1 > 0 else 0, 4),
        "top5_div_top3": round(top5 / top3 if top3 > 0 else 0, 4)
    }
    return context
