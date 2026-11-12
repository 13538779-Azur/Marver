# -*- coding: utf-8 -*-
"""evaluate_zone.py —— 区间评价算子"""
from infra.contracts.registry import declarer
from calculators.evaluate._evaluate_zone_lib import evaluate_zone as _evaluate_zone_pure


@declarer(
    name="evaluate_zone",
    display_name="区间评价器",
    inputs=["val", "thresholds"],
    outputs=["zone_status"]
)
def evaluate_zone(context, params):
    """DAG 算子入口：从 context 取 val 和 thresholds，评价区间"""
    val = context.get("val")
    thresholds = context.get("thresholds")
    if val is None or not thresholds:
        return {"zone_status": "adversarial"}
    return {"zone_status": _evaluate_zone_pure(float(val), thresholds)}
