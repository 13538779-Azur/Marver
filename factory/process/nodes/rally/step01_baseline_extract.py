# -*- coding: utf-8 -*-
"""Step 01：宏观基准与微观提取（客观事实）"""
import pandas as pd
from factory.process.nodes.anchors import node_find_d0, node_find_d5

def run(context):
    df = context["df"]
    
    # 1. 宏观锚点：D0 和 D5
    res_d0 = node_find_d0(context, params={})
    if not res_d0 or not res_d0.get("has_d0"): return context
    context["d0_idx"] = res_d0["d0_idx"]
    
    res_d5 = node_find_d5(context, params={})
    if not res_d5 or not res_d5.get("has_d5"): return context
    context["d5_idx"] = res_d5["d5_idx"]
    
    d0_pos = df.index.get_loc(res_d0["d0_idx"])
    d5_pos = df.index.get_loc(res_d5["d5_idx"])
    seg = df.iloc[d0_pos:d5_pos+1].copy().reset_index(drop=True)
    context["seg"] = seg

    # 2. 宏观基准计算
    if len(seg) < 2:
        context["baseline"] = {}
        context["raw_segments"] = []
        return context

    start_close = float(seg.loc[0, 'close'])
    end_close = float(seg.iloc[-1]['close'])
    total_days = len(seg) - 1
    total_gain = (end_close / start_close - 1) * 100
    daily_avg = total_gain / total_days if total_days > 0 else 0.0

    context["baseline"] = {
        "start_close": start_close, 
        "end_close": end_close,
        "total_gain": round(total_gain, 2),
        "total_days": total_days, 
        "daily_avg": round(daily_avg, 2)
    }

    # 3. 微观原始切分 (raw_segments)
    segments = []
    current_dir = 0
    start_idx = 0
    current_sum = 0.0
    
    first_ret = seg.loc[0, 'daily_return']
    current_dir = 1 if first_ret > 0 else -1 if first_ret < 0 else 0

    for i in range(len(seg)):
        ret = seg.loc[i, 'daily_return']
        direction = 1 if ret > 0 else -1 if ret < 0 else 0
        
        if i > 0 and direction != current_dir:
            segments.append({
                "segment_direction": "up" if current_dir == 1 else "down" if current_dir == -1 else "flat",
                "segment_start_idx": start_idx, 
                "segment_end_idx": i - 1,
                "segment_return": round(current_sum, 2)
            })
            start_idx = i
            current_dir = direction
            current_sum = ret
        else:
            current_dir = direction
            current_sum += ret
            
    segments.append({
        "segment_direction": "up" if current_dir == 1 else "down" if current_dir == -1 else "flat",
        "segment_start_idx": start_idx, 
        "segment_end_idx": len(seg) - 1,
        "segment_return": round(current_sum, 2)
    })
    
    for s in segments:
        s_idx = s["segment_start_idx"]
        e_idx = s["segment_end_idx"]
        s["segment_start_date"] = str(seg.loc[s_idx, 'date'])
        s["segment_end_date"] = str(seg.loc[e_idx, 'date'])
        s["segment_start_close"] = float(seg.loc[s_idx, 'close'])
        s["segment_end_close"] = float(seg.loc[e_idx, 'close'])
        s["segment_days"] = e_idx - s_idx + 1
        s["segment_avg_return"] = round(s["segment_return"] / s["segment_days"], 2) if s["segment_days"] > 0 else 0.0

    context["raw_segments"] = segments
    return context
