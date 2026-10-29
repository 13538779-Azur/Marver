# -*- coding: utf-8 -*-
"""step02_sub_calc_return.py —— 前测模式专属：计算 D0 之后的收益"""
import pandas as pd
from Infra.support.registry import register_operator, register_outputs
from Factory.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step02_sub_calc_return")
@register_outputs(["t_idx", "t_date", "cum_gain", "rally_days", "avg_daily_gain", "has_return"])
def step02_sub_calc_return(context: dict, params: dict) -> dict:
    # 1. 模式守卫
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step02_sub_calc_return 仅限前测(Retrospect)模式，当前: {CURRENT_MODE}")

    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")
    
    if df is None or df.empty or d0_idx is None:
        return {"features": {"has_return": False}}

    df = df.copy()
    
    # 2. 限定在 D0 到 终点 之间
    df_scope = df.loc[d0_idx:]
    if df_scope.empty:
        return {"features": {"has_return": False}}
        
    # 3. 找最高收盘价日
    t_idx = df_scope['收盘'].idxmax()
    
    if t_idx <= d0_idx:
        return {"features": {"has_return": False}}

    # 4. 计算累积涨幅、上涨天数、日均涨幅
    d0_close = float(df.loc[d0_idx, '收盘'])
    t_close = float(df.loc[t_idx, '收盘'])
    
    cum_gain = round((t_close / d0_close - 1) * 100, 2)
    rally_days = int(t_idx - d0_idx)
    avg_daily_gain = round(cum_gain / rally_days, 2)

    return {
        "features": {
            "t_idx": t_idx,
            "t_date": str(df.loc[t_idx, '日期'].date()),
            "cum_gain": cum_gain,
            "rally_days": rally_days,
            "avg_daily_gain": avg_daily_gain,
            "has_return": True
        }
    }
