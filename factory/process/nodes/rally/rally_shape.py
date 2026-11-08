# -*- coding: utf-8 -*-
"""rally_shape.py —— 核心算法：寻找连续上涨波峰，精准锁定唯一主浪与鱼尾"""
import pandas as pd

def extract_rally_shape(df: pd.DataFrame, d0_idx, d5_idx):
    seg = df.loc[d0_idx:d5_idx].copy()
    if len(seg) < 2: return None

    dates = seg.index.tolist()
    returns = seg['daily_return'].fillna(0).values
    
    # 1. 提取连续上涨 >= 2 天的波峰
    waves = []
    current_dir = 0
    start_idx = 0
    current_sum = 0.0
    
    for i in range(len(returns)):
        ret = returns[i]
        direction = 1 if ret > 0 else -1 if ret < 0 else (current_dir if current_dir != 0 else 1)
        if i > 0 and direction != current_dir:
            if current_dir == 1 and (i - start_idx) >= 2:
                waves.append({
                    "start": str(dates[start_idx]), 
                    "end": str(dates[i-1]), 
                    "end_close": float(seg.iloc[i-1]["收盘"]), 
                })
            start_idx = i
            current_dir = direction
            current_sum = ret
        else:
            current_dir = direction
            current_sum += ret
            
    if current_dir == 1 and (len(returns) - start_idx) >= 2:
        waves.append({
            "start": str(dates[start_idx]), 
            "end": str(dates[-1]), 
            "end_close": float(seg.iloc[-1]["收盘"]), 
        })
        
    if not waves:
        return None

    # 2. 波峰遍历与形态判定
    max_peak_close = -1
    miss_count = 0
    total_misses = 0
    
    main_wave = None
    fish_tail_close = None
    
    main_ended = False
    
    d0_date = str(dates[0])
    d0_close = float(seg.iloc[0]["收盘"])
    
    for w in waves:
        is_new_high = w["end_close"] > max_peak_close
        
        if not main_ended:
            if is_new_high:
                max_peak_close = w["end_close"]
                miss_count = 0
                main_wave = {
                    "end_date": w["end"],
                    "close": w["end_close"],
                }
            else:
                miss_count += 1
                total_misses += 1
                if miss_count >= 2:
                    main_ended = True
        else:
            if is_new_high:
                fish_tail_close = w["end_close"]
                
    # 3. 整理结论与特征
    if not main_wave:
        return {"pattern": "无有效主浪"}
        
    main_gain = round((main_wave["close"] / d0_close - 1) * 100, 2)
    
    if not main_ended:
        pattern = "震荡箱体" if total_misses > 0 else "单边主浪"
    else:
        pattern = "主浪衰竭" if fish_tail_close is None else "主浪 + 鱼尾"

    return {
        "pattern": pattern,
        "start_date": d0_date,
        "end_date": main_wave["end_date"],
        "gain": main_gain,
        "close": main_wave["close"],
        "fish_tail_close": fish_tail_close
    }
