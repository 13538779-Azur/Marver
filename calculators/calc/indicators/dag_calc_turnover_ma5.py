# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.indicators._indicators_lib import calc_turnover_ma5


@declarer(
    name="dag_calc_turnover_ma5",
    display_name="DAG-换手率均线比较",
    inputs=[],
    outputs=["turnover_ma5_ratio"]
)
def dag_calc_turnover_ma5(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_turnover_ma5(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
