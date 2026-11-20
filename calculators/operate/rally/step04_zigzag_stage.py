# -*- coding: utf-8 -*-
"""Step 04：ZigZag 生成 (寻找波谷并组装宏观段)"""
def run(context):
    seg = context["seg"]
    valid_peaks = context.get("valid_peaks", [])
    
    if not valid_peaks:
        context["segments"] = []
        return context

    # 组装 ZigZag 节点
    d0_close = float(seg.loc[0, 'close'])
    zigzag_nodes = [{"idx": 0, "close": d0_close, "type": "trough"}]
    
    last_peak_idx = 0
    for p in valid_peaks:
        # 找上一个峰到当前峰之间的最低点
        if last_peak_idx > 0:
            slice_close = seg.iloc[last_peak_idx:p["idx"]+1]['close']
            min_close = float(slice_close.min())
            min_idx = slice_close.idxmin()
            if min_idx != last_peak_idx:
                zigzag_nodes.append({"idx": min_idx, "close": min_close, "type": "trough"})
                
        # 加入当前峰
        zigzag_nodes.append({"idx": p["idx"], "close": p["close"], "type": "peak"})
        last_peak_idx = p["idx"]

    # 收尾：如果末尾是峰，补上 D5 之前的最低点
    if zigzag_nodes[-1]["type"] == "peak":
        slice_close = seg.iloc[last_peak_idx:]['close']
        min_close = float(slice_close.min())
        min_idx = slice_close.idxmin()
        if min_idx != last_peak_idx:
            zigzag_nodes.append({"idx": min_idx, "close": min_close, "type": "trough"})

    # 映射为最终规范的 segments
    segments = []
    for i in range(1, len(zigzag_nodes)):
        prev_node = zigzag_nodes[i-1]
        curr_node = zigzag_nodes[i]
        
        start_idx = prev_node["idx"]
        end_idx = curr_node["idx"]
        
        seg_return = (curr_node["close"] / prev_node["close"] - 1) * 100
        seg_days = end_idx - start_idx + 1
        seg_avg = seg_return / seg_days if seg_days > 0 else 0.0
        
        segments.append({
            "segment_direction": "up" if curr_node["type"] == "peak" else "down",
            "segment_start_idx": start_idx,
            "segment_end_idx": end_idx,
            "segment_start_date": str(seg.loc[start_idx, 'date']),
            "segment_end_date": str(seg.loc[end_idx, 'date']),
            "segment_start_close": float(prev_node["close"]),
            "segment_end_close": float(curr_node["close"]),
            "segment_days": seg_days,
            "segment_return": round(seg_return, 2),
            "segment_avg_return": round(seg_avg, 2)
        })

    context["segments"] = segments
    return context
