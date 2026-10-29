# -*- coding: utf-8 -*-
"""step01_find_d0.py —— 前测模式专属：寻找 D0"""
import pandas as pd
from Infra.support.registry import register_operator, register_outputs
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
    
    end_pos = len(df) - 1

    # 2. 区间1：[end-59, end] 共 60 天
    seg1 = df.iloc[max(0, end_pos - 59): end_pos + 1]
    idx1 = seg1['最低'].idxmin()
    val1 = float(df.loc[idx1, '最低'])

    # 3. 区间2：[end-179, end-60] 共 120 天
    seg2 = df.iloc[max(0, end_pos - 179): end_pos - 59]
    idx2 = seg2['最低'].idxmin()
    val2 = float(df.loc[idx2, '最低'])

    # 4. 取更低者，相等取更早（区间2更早）
    if val2 <= val1:
        final_idx = idx2
    else:
        final_idx = idx1
        
    return {
        "features": {
            "d0_idx": final_idx,
            "d0_date": str(df.loc[final_idx, '日期'].date()),
            "d0_close": float(df.loc[final_idx, '收盘']),
            "d0_ma60": float(df.loc[final_idx, 'MA60']) if 'MA60' in df.columns and not pd.isna(df.loc[final_idx, 'MA60']) else None,
            "has_d0": True
        }
    }
