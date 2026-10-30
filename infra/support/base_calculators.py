# -*- coding: utf-8 -*-
"""base_calculators.py —— 业务层通用单值算子（注册调度）"""
import pandas as pd
from Infra.support.registry import register_operator, register_outputs


def calc_cum_gain(df: pd.DataFrame, start_idx, end_idx):
    """计算 start_idx → end_idx 的累积涨跌幅(%)，保留2位。"""
    if start_idx is None or end_idx is None or end_idx == start_idx:
        return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    return round((end_close / start_close - 1) * 100, 2)


@register_operator("calc_cum_gain")
@register_outputs(["cum_gain"])
def op_calc_cum_gain(context: dict, params: dict) -> dict:
    """算子入口：从 features 取起止索引，算 cum_gain。"""
    df = context.get("df")
    feats = context.get("features", {})
    start_idx = feats.get(params.get("start_key"))
    end_idx = feats.get(params.get("end_key"))
    return {"features": {"cum_gain": calc_cum_gain(df, start_idx, end_idx)}}
