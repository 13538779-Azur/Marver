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
    start_close = float(df.loc[start_idx, 'close'])
    end_close = float(df.loc[end_idx, 'close'])
    return round((end_close / start_close - 1) * 100, 2)


@register_calc(
    name="calc_cum_return",
    display_name="累计收益率计算",
    category={"type": "function", "kind": "calculate", "group": "base_calculator"},
    inputs=["df", "d0_idx", "d5_idx"],
    outputs=["cum_return"]
)
def op_calc_cum_return(context: dict, params: dict) -> dict:
    """算子入口：从 context 顶层取起止索引，算 cum_return（百分数口径）。"""
    df = context.get("df")
    start_key = params.get("start_key", "d0_idx")
    end_key = params.get("end_key", "d5_idx")
    
    start_idx = context.get(start_key)
    end_idx = context.get(end_key)
    
    ret = calc_cum_return(df, start_idx, end_idx)
    return {"cum_return": ret}
