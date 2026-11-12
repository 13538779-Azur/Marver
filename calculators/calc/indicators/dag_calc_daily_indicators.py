# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.indicators._indicators_lib import calc_daily_indicators


@declarer(
    name="dag_calc_daily_indicators",
    display_name="DAG-日常基础指标",
    inputs=[],
    outputs=["turnover_ratio", "typical_price", "daily_return", "amplitude"]
)
def dag_calc_daily_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_daily_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
