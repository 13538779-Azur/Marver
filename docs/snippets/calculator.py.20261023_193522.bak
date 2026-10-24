# -*- coding: utf-8 -*-
"""indicators/core.py —— 局部纯算法 (单边下跌专属)"""
import pandas as pd

def find_d0x(df_scope):
    """找锚点 D0x：区间内最低价"""
    return df_scope['最低'].idxmin()

def find_d1(df, d0x_idx):
    """找 MA60 拐点 D1"""
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                return i
    return None

def find_d2(df, d1_idx, d0x_idx):
    """找地量 D2"""
    seg = df.loc[d1_idx:d0x_idx, 'TA20'].dropna()
    if seg.empty:
        return None
    return seg.idxmin()

def find_d3(df, d0x_idx, p):
    """找异动信号 D3"""
    for i in range(d0x_idx + 1, len(df)):
        chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
        ratio = df.loc[i, '换手率TR'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
        if chg > p["a_chg"] and p["a_ratio_lo"] < ratio < p["a_ratio_hi"]:
            return i
        if i - 3 >= 0:
            chg_3d = (df.loc[i, '收盘'] / df.loc[i-3, '收盘'] - 1) * 100
            ratio_b = df.loc[i, 'TA3'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
            if chg_3d > p["b_chg_3d"] and p["b_ratio_lo"] < ratio_b < p["b_ratio_hi"]:
                return i
    return None

def calc_phase_stats(df, start_i, end_i):
    """计算阶段统计特征"""
    if start_i > end_i: return {"len":0, "mean":0, "var":0}
    sub = df.loc[start_i:end_i]
    return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}

def find_all_rallies(df: pd.DataFrame, p: dict) -> list:
    """
    纯客观计算：找出所有以首板为起点、以动能衰竭为终点的波段，并计算其涨幅。
    不进行 25% 的门槛过滤。
    """
    rallies = []
    limit_up_ratio = float(p.get("limit_up_ratio_H", 9.8))
    
    start_idx = 0
    loop_count = 0  # 🚨 安全阀
    while start_idx < len(df) - 2:
        loop_count += 1
        if loop_count > 500:  # 强制跳出，防止死循环
            print("[Calculator] 多浪扫描超过 500 次，强制终止。")
            break
        t_idx = None
        # 找首板 T
        for i in range(start_idx, len(df)):
            if i == 0: continue
            chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
            is_limit_up = (chg >= limit_up_ratio) and (df.loc[i, '收盘'] == df.loc[i, '最高'])
            if is_limit_up:
                t_idx = i
                break
                
        if t_idx is None:
            break
            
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
        
        # 无论涨幅多少，全都记录下来
        days = max_idx - buy_idx + 1
        daily_avg = ((top_close / buy_close) ** (1 / days) - 1) * 100 if days > 1 else gain
        
        rallies.append({
            "t_date": str(df.loc[t_idx, '日期'].date()) if hasattr(df.loc[t_idx, '日期'], 'date') else str(df.loc[t_idx, '日期']),
            "buy_date": str(df.loc[buy_idx, '日期'].date()) if hasattr(df.loc[buy_idx, '日期'], 'date') else str(df.loc[buy_idx, '日期']),
            "top_date": str(df.loc[max_idx, '日期'].date()) if hasattr(df.loc[max_idx, '日期'], 'date') else str(df.loc[max_idx, '日期']),
            "gain": round(gain, 2),
            "days": days,
            "daily_avg": round(daily_avg, 2),
            "t_idx": t_idx,
            "buy_idx": buy_idx,
            "top_idx": max_idx
        })
            
        if end_idx is not None:
            start_idx = end_idx + 1
        else:
            break
            
    return rallies


def calc_cumulative_return(df: pd.DataFrame, start_idx: int, end_idx: int) -> float:
    """唯一区间收益计算器：(终点收盘价 / 起点收盘价 - 1) * 100"""
    if start_idx is None or end_idx is None or start_idx >= len(df) or end_idx >= len(df):
        return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    if start_close == 0:
        return None
    return round((end_close / start_close - 1) * 100, 2)
