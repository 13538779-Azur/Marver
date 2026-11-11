# -*- coding: utf-8 -*-
"""standard_evaluator.py —— 通用区间评价器"""
from infra.contracts.registry import register_evaluate


def _compare_thresholds(val, min_core, min_edge, max_core, max_edge):
    """底层判别：比较数值和阈值区间"""
    if val is None:
        return "adversarial"
    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_core is not None and val < min_core) or (max_core is not None and val > max_core):
        return "edge"
    return "valid"


def evaluate_zone(val, thresholds: dict) -> str:
    """
    通用区间评价器（纯函数）：只做比较，不关心阈值从哪来。
    thresholds: {"min_edge":.., "min_core":.., "max_core":.., "max_edge":..}
    """
    return _compare_thresholds(
        val,
        thresholds["min_core"],
        thresholds["min_edge"],
        thresholds["max_core"],
        thresholds["max_edge"],
    )


@register_evaluate(
    name="evaluate_zone",
    display_name="区间评价器",
    category={"type": "function", "kind": "evaluate", "group": "standard_evaluator"},
    inputs=["val", "thresholds"],
    outputs=["zone_status"]
)
def evaluate_zone_op(context: dict, params: dict) -> dict:
    """DAG 算子入口：从 context 取 val 和 thresholds，评价区间"""
    val = context.get("val")
    thresholds = context.get("thresholds")
    if val is None or not thresholds:
        return {"zone_status": "adversarial"}
    return {"zone_status": evaluate_zone(float(val), thresholds)}
