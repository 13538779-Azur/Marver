# -*- coding: utf-8 -*-
"""_evaluate_zone_lib.py —— 区间评价纯函数库"""


def _compare_thresholds(val, min_valid, min_edge, max_valid, max_edge):
    """底层判别：比较数值和阈值区间"""
    if val is None:
        return "adversarial"
    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_valid is not None and val < min_valid) or (max_valid is not None and val > max_valid):
        return "edge"
    return "valid"


def _evaluate_zone(val, thresholds: dict) -> str:
    """通用区间评价器：只做比较，不关心阈值从哪来。
    thresholds: {"min_edge":.., "min_valid":.., "max_valid":.., "max_edge":..}
    """
    return _compare_thresholds(
        val,
        thresholds["min_valid"],
        thresholds["min_edge"],
        thresholds["max_valid"],
        thresholds["max_edge"],
    )


def _evaluate_zone_distribution(values, thresholds: dict) -> list:
    """通用区间分布统计：统计落在 5 个区间的数量与占比。"""
    min_edge = thresholds["min_edge"]
    min_valid = thresholds["min_valid"]
    max_valid = thresholds["max_valid"]
    max_edge = thresholds["max_edge"]

    bins = [
        {"range": f"<{min_edge}", "count": 0},
        {"range": f"[{min_edge},{min_valid})", "count": 0},
        {"range": f"[{min_valid},{max_valid}]", "count": 0},
        {"range": f"({max_valid},{max_edge}]", "count": 0},
        {"range": f">{max_edge}", "count": 0},
    ]

    vals = [v for v in values if v is not None]
    if not vals:
        return bins

    for v in vals:
        if v < min_edge:
            bins[0]["count"] += 1
        elif v < min_valid:
            bins[1]["count"] += 1
        elif v <= max_valid:
            bins[2]["count"] += 1
        elif v <= max_edge:
            bins[3]["count"] += 1
        else:
            bins[4]["count"] += 1

    for b in bins:
        b["pct"] = round(b["count"] / len(vals) * 100, 2)

    return bins
