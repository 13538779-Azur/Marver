# -*- coding: utf-8 -*-
"""factory/operators/rallies.py —— 纯主升浪波段扫描"""
import pandas as pd

def calc_find_all_rallies(df: pd.DataFrame, p: dict) -> list:
    rallies = []
    limit_up_ratio = float(p.get("limit_up_ratio_H", 9.8))
    
    start_idx = 0
    loop_count = 0
    while start_idx < len(df) - 2:
        loop_count += 1
        if loop_count > 500: break # 安全阀
        t_idx = None
        for i in range(start_idx, len(df)):
            if i == 0: continue
            chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
            is_limit_up = (chg >= limit_up_ratio) and (df.loc[i, '收盘'] == df.loc[i, '最高'])
            if is_limit_up:
                t_idx = i
                break
                
        if t_idx is None: break
            
        max_close = df.loc[t_idx, '收盘']
        max_idx = t_idx
        prev_close = df.loc[t_idx, '收盘']
        
        end_idx = None
        for j in range(t_idx + 1, len(df)):
            curr_close = df.loc[j, '收盘']
            if curr_close > max_close:
                max_close = curr_close
                max_idx = j
            cond_a = (curr_close / max_close - 1) * 100 <= -5.0
            cond_b = (curr_close < max_close) and (prev_close < max_close)
            if cond_a or cond_b:
                end_idx = j
                break
            prev_close = curr_close
            
        buy_idx = t_idx - 1
        buy_close = df.loc[buy_idx, '收盘']
        top_close = max_close
        gain = (top_close / buy_close - 1) * 100
        days = max_idx - buy_idx + 1
        daily_avg = ((top_close / buy_close) ** (1 / days) - 1) * 100 if days > 1 else gain
        
        rallies.append({
            "t_date": str(df.loc[t_idx, '日期'].date()) if hasattr(df.loc[t_idx, '日期'], 'date') else str(df.loc[t_idx, '日期']),
            "buy_date": str(df.loc[buy_idx, '日期'].date()) if hasattr(df.loc[buy_idx, '日期'], 'date') else str(df.loc[buy_idx, '日期']),
            "top_date": str(df.loc[max_idx, '日期'].date()) if hasattr(df.loc[max_idx, '日期'], 'date') else str(df.loc[max_idx, '日期']),
            "gain": round(gain, 2), "days": days, "daily_avg": round(daily_avg, 2),
            "t_idx": t_idx, "buy_idx": buy_idx, "top_idx": max_idx
        })
            
        if end_idx is not None: start_idx = end_idx + 1
        else: break
            
    return rallies
