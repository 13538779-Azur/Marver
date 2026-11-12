# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.indicators._indicators_lib import calc_turnover_daily


@declarer(
    name="dag_calc_turnover_daily",
    display_name="DAG-换手率日比较",
    inputs=[],
    outputs=["turnover_daily"]
)
def dag_calc_turnover_daily(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_turnover_daily(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
