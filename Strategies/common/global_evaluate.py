# -*- coding: utf-8 -*-
"""
全局通用算子集 (纯计算，不结合 params)
"""
import pandas as pd

def evaluate_global(df: pd.DataFrame) -> dict:
    if df.empty:
        return {}

    results = {}
    
    # ================= 1. 基准评价 (日线级别) =================
    # 计算最后一天的涨跌幅
    last_chg = (df['收盘'].iloc[-1] / df['收盘'].iloc[-2] - 1) * 100 if len(df) > 1 else 0
    last_high = df['最高'].iloc[-1]
    last_low = df['最低'].iloc[-1]
    
    # 触及标识
    is_touch_up = last_chg >= 9.8 and df['收盘'].iloc[-1] == last_high
    is_touch_down = last_chg <= -9.8 and df['收盘'].iloc[-1] == last_low
    
    results["last_day_chg"] = round(last_chg, 2)
    results["touch_limit_up"] = bool(is_touch_up)
    results["touch_limit_down"] = bool(is_touch_down)
    
    # 振幅
    last_amp = (last_high - last_low) / df['收盘'].iloc[-2] * 100 if len(df) > 1 else 0
    results["last_day_amp"] = round(last_amp, 2)

    # ================= 2 & 3. 收益与风险 (阶段级别) =================
    # 累积涨幅
    cum_return = (df['收盘'].iloc[-1] / df['收盘'].iloc[0] - 1) * 100
    # 日均涨幅
    daily_avg = ((df['收盘'].iloc[-1] / df['收盘'].iloc[0]) ** (1 / len(df)) - 1) * 100
    # 最大回撤
    rolling_max = df['收盘'].cummax()
    drawdown = (df['收盘'] / rolling_max - 1) * 100
    max_dd = drawdown.min()

    results["cum_return"] = round(cum_return, 2)
    results["daily_avg"] = round(daily_avg, 2)
    results["max_dd"] = round(max_dd, 2)
    results["grade"] = "TBD" # 评级由主流程结合 params 判定

    return results
