# -*- coding: utf-8 -*-
"""step05_find_d5.py —— 前测模式专属：寻找 D5 (D0 之后最高收盘价日)"""
import pandas as pd
from Factory.common.registry import register_operator, register_outputs
from Factory.common.registry import OPERATOR_REGISTRY
from Infra.coordinate.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step05_find_d5")
@register_outputs(["d5_idx", "d5_date", "d5_close", "d0_d5_gain", "has_d5"])
def step05_find_d5(context: dict, params: dict) -> dict:
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step05_find_d5 仅限前测模式，当前: {CURRENT_MODE}")

    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")

    if df is None or df.empty:
        raise ValueError("❌ 没数据：df为空")
    if d0_idx is None:
        raise ValueError("❌ 流程错：d0_idx未就绪")

    df = df.copy()
    df['收盘'] = pd.to_numeric(df['收盘'], errors='coerce')

    df_scope = df.loc[d0_idx + 1:]
    if df_scope.empty:
        return {"features": {"has_d5": False}}

    d5_idx = df_scope['收盘'].idxmax()

    return {
        "features": {
            "d5_idx": d5_idx,
            "d5_date": str(df.loc[d5_idx, '日期'].date()),
            "d5_close": float(df.loc[d5_idx, '收盘']),
            "d0_d5_gain": _op_cum_return(context, {"start_key": "d0_idx", "end_key": "d5_idx"}),
            "has_d5": True
        }
    }


def _op_cum_return(context, params):
    """调用注册中心 calc_cum_return 算子，返回单值。"""
    import Infra.support.base_calculators  # noqa: F401 触发注册
    from Factory.common.registry import OPERATOR_REGISTRY
    res = OPERATOR_REGISTRY["calc_cum_return"](context, params)
    return res["features"].get("cum_return")
