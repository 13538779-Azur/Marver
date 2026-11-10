# -*- coding: utf-8 -*-
"""Step 02：宏观结构提取（ZigZag 无缝隙生成 + 连乘验算）"""
def run(context):
    seg = context["seg"]
    baseline = context.get("baseline", {})
    raw_segs = context.get("raw_segments", [])
    
    if not raw_segs or not baseline:
        context["segments"] = []
        context["is_valid"] = False
        return context

    # 1. 提取基础节点
    raw_nodes = []
    for s in raw_segs:
        if s["segment_direction"] in ["up", "down"]:
            raw_nodes.append({
                "direction": "high" if s["segment_direction"] == "up" else "low", 
                "idx": s["segment_end_idx"], 
                "close": s["segment_end_close"],
                "date": s["segment_end_date"]
            })

    if not raw_nodes:
        context["segments"] = []
        context["is_valid"] = False
        return context

    # 2. 分类高点与低点
    max_price = -1.0
    for n in raw_nodes:
        if n["direction"] == "high":
            if n["close"] > max_price:
                n["node_type"] = "segment_high"
                max_price = n["close"]
            else:
                n["node_type"] = "segment_sub_high"
        else:
            n["node_type"] = "segment_sub_low" 

    high_indices = [i for i, n in enumerate(raw_nodes) if n["node_type"] == "segment_high"]
    for i in range(len(high_indices) - 1):
        start_h = high_indices[i]
        end_h = high_indices[i+1]
        troughs_between = [n for n in raw_nodes[start_h:end_h] if n["direction"] == "low"]
        if troughs_between:
            true_low_node = min(troughs_between, key=lambda x: x["close"])
            true_low_node["node_type"] = "segment_low"

    context["nodes"] = raw_nodes

    # 3. 提取纯净 ZigZag 骨架 (只留 segment_high / segment_low)
    zigzag_nodes = [{"idx": 0, "close": float(seg.loc[0, 'close']), "date": str(seg.loc[0, 'date']), "type": "start"}] # 强制起点
    for n in raw_nodes:
        if n["node_type"] in ("segment_high", "segment_low"):
            zigzag_nodes.append({"idx": n["idx"], "close": n["close"], "date": n["date"], "type": n["direction"]})
            
    # 强制终点 D5 (防止最后一段没连上)
    last_idx = len(seg) - 1
    if zigzag_nodes[-1]["idx"] != last_idx:
        zigzag_nodes.append({"idx": last_idx, "close": float(seg.loc[last_idx, 'close']), "date": str(seg.loc[last_idx, 'date']), "type": "end"})

    # 强制顶底交替，如果相邻节点是同向（比如两个高点），保留极值
    cleaned_zigzag = []
    for p in zigzag_nodes:
        if not cleaned_zigzag:
            cleaned_zigzag.append(p)
        elif p["type"] == cleaned_zigzag[-1]["type"] and p["type"] in ("high", "low"):
            if p["type"] == "high" and p["close"] > cleaned_zigzag[-1]["close"]:
                cleaned_zigzag[-1] = p
            elif p["type"] == "low" and p["close"] < cleaned_zigzag[-1]["close"]:
                cleaned_zigzag[-1] = p
        else:
            cleaned_zigzag.append(p)

    # 4. 生成最终的 segments 并计算
    final_segments = []
    for i in range(1, len(cleaned_zigzag)):
        prev_node = cleaned_zigzag[i-1]
        curr_node = cleaned_zigzag[i]
        
        start_idx = prev_node["idx"]
        end_idx = curr_node["idx"]
        
        seg_return = (curr_node["close"] / prev_node["close"] - 1) * 100
        seg_days = end_idx - start_idx
        if seg_days == 0: seg_days = 1 # 同一天算作1天
        seg_avg = seg_return / seg_days
        
        final_segments.append({
            "segment_direction": "up" if curr_node["close"] > prev_node["close"] else "down",
            "segment_start_idx": start_idx,
            "segment_end_idx": end_idx,
            "segment_start_date": prev_node["date"],
            "segment_end_date": curr_node["date"],
            "segment_start_close": float(prev_node["close"]),
            "segment_end_close": float(curr_node["close"]),
            "segment_days": seg_days,
            "segment_return": round(seg_return, 2),
            "segment_avg_return": round(seg_avg, 2)
        })

    # 5. 连乘验算
    compounded = 1.0
    for s in final_segments:
        compounded *= (1 + s["segment_return"] / 100)
    calculated_total_gain = (compounded - 1) * 100
    
    expected_total_gain = baseline["total_gain"]
    # 允许因为四舍五入带来的 0.1% 误差
    is_valid = abs(calculated_total_gain - expected_total_gain) < 0.1 

    context["segments"] = final_segments
    context["compound_check"] = {
        "expected": expected_total_gain,
        "calculated": round(calculated_total_gain, 2),
        "is_valid": is_valid
    }
    return context
