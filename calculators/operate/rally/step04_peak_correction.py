# -*- coding: utf-8 -*-
"""Step 04：主浪顶确认、双重验证与合并修正"""
def run(context):
    seg = context["seg"]
    segments = context.get("segments", [])
    baseline = context.get("baseline", {})
    
    if not segments or not baseline:
        context["peak_info"] = {}
        return context

    d0_close = baseline["start_close"]
    total_days = baseline["total_days"]
    total_return = baseline["total_gain"]
    overall_daily_avg = baseline["daily_avg"]

    # ========== 第一步：确认初始主升浪 ==========
    up_segments = [s for s in segments if s["segment_direction"] == "up"]
    if not up_segments:
        context["peak_info"] = {}
        return context
        
    # 找到涨幅最大的那一段
    max_return_segment = max(up_segments, key=lambda x: x["segment_return"])
    max_return_idx = segments.index(max_return_segment)
    
    # 未修正前的最高收盘价
    original_peak_idx = max_return_segment["segment_end_idx"]
    original_peak_close = max_return_segment["segment_end_close"]
    original_peak_date = max_return_segment["segment_end_date"]

    # ========== 第二步：双重验证 ==========
    # 1. 主验证
    days_to_peak = original_peak_idx
    return_to_peak = (original_peak_close / d0_close - 1) * 100
    daily_to_peak = return_to_peak / days_to_peak if days_to_peak > 0 else 0
    valid_main_check = daily_to_peak > overall_daily_avg

    # 2. 辅助验证 (涨幅 > 2/3 的高点中，日均最高的一天)
    valid_peak_2_3 = None
    candidates_2_3 = []
    for p in context.get("nodes", []):
        if p["node_type"] == "segment_high":
            p_return = (p["close"] / d0_close - 1) * 100
            if p_return >= total_return * (2 / 3):
                p_days = p["idx"]
                p_daily = p_return / p_days if p_days > 0 else 0
                candidates_2_3.append({
                    "date": p["date"],
                    "close": p["close"],
                    "daily": p_daily
                })
    if candidates_2_3:
        valid_peak_2_3 = max(candidates_2_3, key=lambda x: x["daily"])

    # ========== 第三步：尝试合并 ==========
    down_segments = [s for s in segments if s["segment_direction"] == "down"]
    max_drawdown_segment = min(down_segments, key=lambda x: x["segment_return"]) if down_segments else None
    max_drawdown_idx = segments.index(max_drawdown_segment) if max_drawdown_segment else -1

    left_bound = max_return_idx
    right_bound = max_return_idx
    left_stop_reason = "到达边界"
    right_stop_reason = "到达边界"

    # 1. 向左合并
    while left_bound >= 2:
        test_start_idx = segments[left_bound-2]["segment_start_idx"]
        test_end_idx = segments[right_bound]["segment_end_idx"]
        
        test_days = test_end_idx - test_start_idx
        test_return = (segments[right_bound]["segment_end_close"] / segments[left_bound-2]["segment_start_close"] - 1) * 100
        test_daily = test_return / test_days if test_days > 0 else 0
        
        is_drawdown_top1 = (left_bound - 1 == max_drawdown_idx)
        
        if is_drawdown_top1:
            left_stop_reason = "遇到最大回撤段"
            break
        elif test_daily <= overall_daily_avg:
            left_stop_reason = "日均不达标"
            break
        else:
            left_bound -= 2

    # 2. 向右合并
    while right_bound + 2 < len(segments):
        test_start_idx = segments[left_bound]["segment_start_idx"]
        test_end_idx = segments[right_bound+2]["segment_end_idx"]
        
        test_days = test_end_idx - test_start_idx
        test_return = (segments[right_bound+2]["segment_end_close"] / segments[left_bound]["segment_start_close"] - 1) * 100
        test_daily = test_return / test_days if test_days > 0 else 0
        
        is_drawdown_top1 = (right_bound + 1 == max_drawdown_idx)
        
        if is_drawdown_top1:
            right_stop_reason = "遇到最大回撤段"
            break
        elif test_daily <= overall_daily_avg:
            right_stop_reason = "日均不达标"
            break
        else:
            right_bound += 2

    # ========== 输出结果 ==========
    merged_start_idx = segments[left_bound]["segment_start_idx"]
    merged_end_idx = segments[right_bound]["segment_end_idx"]
    merged_start_date = segments[left_bound]["segment_start_date"]
    merged_end_date = segments[right_bound]["segment_end_date"]
    merged_start_close = segments[left_bound]["segment_start_close"]
    merged_end_close = segments[right_bound]["segment_end_close"]
    
    merged_days = merged_end_idx - merged_start_idx
    merged_return = (merged_end_close / merged_start_close - 1) * 100
    merged_daily = merged_return / merged_days if merged_days > 0 else 0

    context["peak_info"] = {
        "max_return_segment": {
            "start_date": max_return_segment["segment_start_date"],
            "end_date": max_return_segment["segment_end_date"],
            "return": max_return_segment["segment_return"],
            "daily": max_return_segment["segment_avg_return"]
        },
        "original_peak": {
            "date": original_peak_date,
            "close": original_peak_close
        },
        "main_check": {
            "daily_to_peak": round(daily_to_peak, 2),
            "overall_daily_avg": overall_daily_avg,
            "is_valid": valid_main_check
        },
        "aux_check_2_3": valid_peak_2_3,
        "merged_rally_stage": {
            "start_date": merged_start_date,
            "end_date": merged_end_date,
            "days": merged_days,
            "return": round(merged_return, 2),
            "daily": round(merged_daily, 2),
            "left_stop": left_stop_reason,
            "right_stop": right_stop_reason
        }
    }
    return context
