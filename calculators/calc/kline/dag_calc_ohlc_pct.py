# -*- coding: utf-8 -*-
from infra.contracts.registry import declarer
from calculators.calc.kline._kline_lib import calc_ohlc_pct


@declarer(
    name="dag_calc_ohlc_pct",
    display_name="DAG-四价涨跌幅",
    inputs=[],
    outputs=["high_pct", "low_pct"]
)
def dag_calc_ohlc_pct(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_ohlc_pct(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}
