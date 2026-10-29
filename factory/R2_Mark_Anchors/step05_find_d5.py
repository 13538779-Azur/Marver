# -*- coding: utf-8 -*-
"""step05_find_d5.py —— 前测模式专属：寻找 D5 (主升浪启动日)"""
import pandas as pd
from Infra.support.registry import register_operator, register_outputs
from Factory.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step05_find_d5")
@register_outputs(["d5_idx", "d5_date", "d5_role", "has_d5"])
def step05_find_d5(context: dict, params: dict) -> dict:
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step05_find_d5 仅限前测模式，当前: {CURRENT_MODE}")

    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")

    if df is None or df.empty or d0_idx is None:
        raise ValueError("❌ 没数据：df为空或d0_idx未就绪")

    main_class = context.get("features", {}).get("main_class")
    if main_class != "V_reversal":
        raise ValueError(f"❌ 算子不匹配：本函数仅供 V_reversal 寻找 D5，当前大类为 {main_class}")

    df = df.copy()
    df['收盘'] = pd.to_numeric(df['收盘'], errors='coerce')
    df['涨幅'] = df['收盘'].pct_change() * 100
    
    limit_up_threshold = float(params.get("d5_limit_up_ratio", 9.8))

    df_future = df.loc[d0_idx:]
    limit_up_days = df_future[df_future['涨幅'] >= limit_up_threshold]

    if limit_up_days.empty:
        return {"features": {"has_d5": False, "d5_role": "unknown"}}

    d5_idx = limit_up_days.index[0]

    return {
        "features": {
            "d5_idx": d5_idx,
            "d5_date": str(df.loc[d5_idx, '日期'].date()),
            "d5_role": "first_limit_up",
            "has_d5": True
        }
    }
