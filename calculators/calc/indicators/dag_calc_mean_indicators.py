# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.indicators._indicators_lib import calc_mean_indicators


@declarer(
    name="dag_calc_mean_indicators",
    display_name="DAG-均值指标",
    inputs=[],
    outputs=["MA5", "MA10", "MA20", "MA40", "MA60", "turnover_ma3", "turnover_ma5"]
)
def dag_calc_mean_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_mean_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
