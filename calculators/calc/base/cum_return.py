# -*- coding: utf-8 -*-
"""cum_return.py —— 累计收益率算子"""
from infra.contracts.registry import declarer
from calculators.calc.base._cum_return import cum_return as _cum_return_pure


@declarer(
    name="cum_return",
    display_name="累计收益率计算",
    inputs=["d0_idx", "d5_idx"],
    outputs=["cum_return"]
)
def cum_return(context, params):
    """算子入口：从 context 顶层取起止索引，算 cum_return（百分数口径）。"""
    df = context.get("df")
    start_key = params.get("start_key", "d0_idx")
    end_key = params.get("end_key", "d5_idx")

    start_idx = context.get(start_key)
    end_idx = context.get(end_key)

    return {"cum_return": _cum_return_pure(df, start_idx, end_idx)}
