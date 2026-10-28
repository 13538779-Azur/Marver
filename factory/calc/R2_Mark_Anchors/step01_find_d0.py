# -*- coding: utf-8 -*-
"""step01_find_d0.py —— 前测模式专属：寻找 D0"""
import pandas as pd
from Factory.calc.registry import register_operator, register_outputs
from Factory.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step01_find_d0")
@register_outputs(["d0_idx", "d0_date", "d0_close", "d0_ma60", "has_d0"])
def step01_find_d0(context: dict, params: dict) -> dict:
    # 1. 模式守卫：仅前测可用
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step01_find_d0 仅限前测(Retrospect)模式调用，当前模式为: {CURRENT_MODE}")

    df = context.get("df")
    if df is None or df.empty:
        return {"features": {"has_d0": False}}

    df = df.copy()
    df['日期'] = pd.to_datetime(df['日期'])
    
    # 2. 当年最低价
    current_year = df['日期'].max().year
    df_year = df[df['日期'].dt.year == current_year]
    idx_year = df_year['最低'].idxmin()
    val_year = float(df.loc[idx_year, '最低'])
    
    # 3. 近60日最低价
    df_60 = df.tail(60)
    idx_60 = df_60['最低'].idxmin()
    val_60 = float(df.loc[idx_60, '最低'])
    
    # 4. 取更低者（相等取更早）
    if val_year <= val_60:
        final_idx = idx_year
    else:
        final_idx = idx_60
        
    return {
        "features": {
            "d0_idx": final_idx,
            "d0_date": str(df.loc[final_idx, '日期'].date()),
            "d0_close": float(df.loc[final_idx, '收盘']),
            "d0_ma60": float(df.loc[final_idx, 'MA60']) if 'MA60' in df.columns and not pd.isna(df.loc[final_idx, 'MA60']) else None,
            "has_d0": True
        }
    }
