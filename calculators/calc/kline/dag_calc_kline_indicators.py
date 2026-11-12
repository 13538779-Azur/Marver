# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.kline._kline_lib import calc_kline_indicators


@declarer(
    name="dag_calc_kline_indicators",
    display_name="DAG-K线形态指标",
    inputs=[],
    outputs=["gap", "upper_shadow", "upper_shadow_ratio", "lower_shadow",
             "lower_shadow_ratio", "body_change", "body_change_ratio"]
)
def dag_calc_kline_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_kline_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
