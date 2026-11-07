# -*- coding: utf-8 -*-
"""base_calculators.py —— 业务层通用单值算子（注册调度）"""
import pandas as pd
from infra.contracts.registry import register_calc


def calc_cum_return(df: pd.DataFrame, start_idx, end_idx):
    """计算 start_idx → end_idx 的累计收益率。
    返回百分数口径：5.2 表示 5.2%，不是 0.052。
    对齐 qlib 的 cum_ratio - 1 后 ×100；传给 Qlib 前需 /100 转回小数。
    保留 2 位小数；start_idx/end_idx 缺失或相等时返回 None。
    """
    if start_idx is None or end_idx is None or end_idx == start_idx:
        return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    return round((end_close / start_close - 1) * 100, 2)


@register_calc(
    name="calc_cum_return",
    display_name="累计收益率计算",
    category="基础计算",
    inputs=["df", "features"],
    outputs=["cum_return"]
)
def op_calc_cum_return(context: dict, params: dict) -> dict:
    """算子入口：从 features 取起止索引，算 cum_return（百分数口径）。"""
    df = context.get("df")
    feats = context.get("features", {})
    start_idx = feats.get(params.get("start_key"))
    end_idx = feats.get(params.get("end_key"))
    return {"features": {"cum_return": calc_cum_return(df, start_idx, end_idx)}}
