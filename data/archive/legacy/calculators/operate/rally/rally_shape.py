# -*- coding: utf-8 -*-
"""rally_shape.py —— 纯客观事实提取：波峰/波谷骨架与趋势破坏描述（不设阈值）"""
import pandas as pd

def extract_rally_shape(df: pd.DataFrame, d0_idx, d5_idx):
    seg = df.loc[d0_idx:d5_idx].copy()
    if len(seg) < 2: return None

    dates = seg['date'].astype(str).tolist()
    closes = seg['close'].values
    returns = seg['daily_return'].fillna(0).values
    
    # 1. 纯客观提取：连续上涨 >= 2 天的波峰和它们之间的峰谷
    waves = []
    current_dir = 0
    start_idx = 0
    
    for i in range(len(returns)):
        ret = returns[i]
        direction = 1 if ret > 0 else -1 if ret < 0 else (current_dir if current_dir != 0 else 1)
        if i > 0 and direction != current_dir:
            if current_dir == 1 and (i - start_idx) >= 2:
                waves.append({
                    "peak_date": str(dates[i-1]),
                    "peak_close": float(closes[i-1]),
                    "peak_idx": i-1,
                })
            start_idx = i
            current_dir = direction
        else:
            current_dir = direction
            
    if current_dir == 1 and (len(returns) - start_idx) >= 2:
        waves.append({
            "peak_date": str(dates[-1]),
            "peak_close": float(closes[-1]),
            "peak_idx": len(returns)-1,
        })

    if not waves: return None

    # 2. 计算峰谷（波峰之间的最低收盘价）与波段明细
    structure = []
    start_date = str(dates[0])
    start_close = float(closes[0])
    
    # 添加起点
    structure.append({"type": "start", "date": start_date, "close": start_close})

    for i in range(len(waves) - 1):
        curr_peak = waves[i]
        next_peak = waves[i+1]
        
        trough_slice = closes[curr_peak["peak_idx"] : next_peak["peak_idx"] + 1]
        trough_idx_in_slice = trough_slice.argmin()
        abs_trough_idx = curr_peak["peak_idx"] + trough_idx_in_slice
        
        # 客观记录波峰
        structure.append({
            "type": "peak", 
            "date": curr_peak["peak_date"], 
            "close": curr_peak["peak_close"],
            "days_from_prev": curr_peak["peak_idx"] - (structure[-2]["idx"] if len(structure) >= 2 and "idx" in structure[-2] else 0)
        })
        
        # 客观记录峰谷
        structure.append({
            "type": "trough", 
            "date": str(dates[abs_trough_idx]), 
            "close": float(closes[abs_trough_idx]),
            "idx": abs_trough_idx,
            "drawdown_pct": round((float(closes[abs_trough_idx]) - curr_peak["peak_close"]) / curr_peak["peak_close"] * 100, 2)
        })

    # 最后一个波峰
    structure.append({
        "type": "peak", 
        "date": waves[-1]["peak_date"], 
        "close": waves[-1]["peak_close"],
        "idx": waves[-1]["peak_idx"]
    })

    # 3. 趋势破坏（事实描述）：计算是否发生过连续两次未破前高
    max_peak_close = -1
    miss_count = 0
    trend_break_date = None
    
    for p in structure:
        if p["type"] == "peak":
            if p["close"] > max_peak_close:
                max_peak_close = p["close"]
                miss_count = 0
            else:
                miss_count += 1
                if miss_count >= 2 and not trend_break_date:
                    trend_break_date = p["date"]

    # 4. 返回纯客观事实
    return {
        "start_date": start_date,
        "total_gain": round((structure[-1]["close"] / start_close - 1) * 100, 2),
        "peak_count": len([p for p in structure if p["type"] == "peak"]),
        "trend_break_date": trend_break_date, # 如果没有连续两次未破前高，则为 None
        "structure": structure # 完整的顶底交替数组，供前端画图/供 Qlib 拟合
    }
