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

def find_rally_t(df, d3_idx, p):
    """找主升浪首板 T，并返回辅助特征"""
    min_cum_gain = float(p["rally_min_cum_gain"])
    window_n = int(p["rally_window_n"])
    
    for i in range(d3_idx + 1, len(df)):
        close = df.loc[i, '收盘']
        high = df.loc[i, '最高']
        prev_close = df.loc[i-1, '收盘']
        chg_pct = (close / prev_close - 1) * 100
        is_limit_up = (close == high) and (chg_pct >= 9.8)
        
        if is_limit_up and (i + window_n - 1 < len(df)):
            base_close = df.loc[i-1, '收盘']
            end_close = df.loc[i + window_n - 1, '收盘']
            actual_cum_gain = (end_close / base_close - 1) * 100
            
            if actual_cum_gain >= min_cum_gain:
                actual_daily_avg = actual_cum_gain / window_n
                daily_returns = []
                for k in range(window_n):
                    p_close = df.loc[i+k, '收盘']
                    prev_p_close = df.loc[i+k-1, '收盘']
                    daily_returns.append((p_close / prev_p_close - 1) * 100)
                actual_min_gain = min(daily_returns)
                
                return i, {
                    "rally_cum_gain": round(actual_cum_gain, 2),
                    "rally_daily_avg": round(actual_daily_avg, 2),
                    "rally_min_gain": round(actual_min_gain, 2)
                }
    return None, {}

def calc_phase_stats(df, start_i, end_i):
    """计算阶段统计特征"""
    if start_i > end_i: return {"len":0, "mean":0, "var":0}
    sub = df.loc[start_i:end_i]
    return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}
