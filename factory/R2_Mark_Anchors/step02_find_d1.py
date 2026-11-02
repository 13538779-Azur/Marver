# -*- coding: utf-8 -*-
"""step02_find_d1.py —— 前测模式专属：寻找 D1 + 形态分类"""
import pandas as pd
from Factory.common.registry import register_operator, register_outputs
from Factory.common.registry import OPERATOR_REGISTRY
from Infra.coordinate.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step02_find_d1")
@register_outputs(["d1_idx", "d1_date", "d1_ma60", "d1_d0_days", "main_class", "d0_d1_gain", "has_d1"])
def step02_find_d1(context: dict, params: dict) -> dict:
    # 1. 模式守卫
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step02_find_d1 仅限前测(prev_test)模式，当前: {CURRENT_MODE}")

    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")
    
    if df is None or df.empty or d0_idx is None or d0_idx < 60:
        return {"features": {"has_d1": False}}

    df = df.copy()
    
    A_val_raw = df.loc[d0_idx - 60, 'MA60']
    C_val_raw = df.loc[d0_idx, 'MA60']
    
    if pd.isna(A_val_raw) or pd.isna(C_val_raw):
        return {"features": {"has_d1": False, "main_class": "unknown"}}
        
    A_val = float(A_val_raw)
    C_val = float(C_val_raw)
    
    interval = df.iloc[d0_idx - 59 : d0_idx]
    if interval.empty:
        return {"features": {"has_d1": False}}
        
    d1_idx = None
    main_class = ""
    
    if A_val > C_val:
        main_class = "V_reversal"
        max_b_val = float(interval['MA60'].max())
        idx_max_b = interval['MA60'].idxmax()
        
        if max_b_val > A_val:
            d1_idx = idx_max_b
        else:
            curr_idx = d0_idx - 60
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'MA60'])
                prev_val = float(df.loc[curr_idx - 1, 'MA60'])
                if prev_val <= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1
    else:
        main_class = "Up_trend"
        min_b_val = float(interval['MA60'].min())
        idx_min_b = interval['MA60'].idxmin()
        
        if min_b_val < A_val:
            d1_idx = idx_min_b
        else:
            curr_idx = d0_idx - 60
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'MA60'])
                prev_val = float(df.loc[curr_idx - 1, 'MA60'])
                if prev_val >= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1

    if d1_idx is None:
        return {"features": {"has_d1": False, "main_class": main_class}}

    drop_days = int(d0_idx - d1_idx)
    
    return {
        "features": {
            "d1_idx": d1_idx,
            "d1_date": str(df.loc[d1_idx, '日期'].date()),
            "d1_ma60": float(df.loc[d1_idx, 'MA60']),
            "d1_d0_days": drop_days,
            "main_class": main_class,
            "d0_d1_gain": _op_cum_return(context, {"start_key": "d1_idx", "end_key": "d0_idx"}),
            "has_d1": True
        }
    }


def _op_cum_return(context, params):
    """调用注册中心 calc_cum_return 算子，返回单值。"""
    import Infra.support.base_calculators  # noqa: F401 触发注册
    from Factory.common.registry import OPERATOR_REGISTRY
    res = OPERATOR_REGISTRY["calc_cum_return"](context, params)
    return res["features"].get("cum_return")
