# -*- coding: utf-8 -*-
"""evaluate_valid.py —— 区间划分（四值五区：valid / edge / adversarial）

段落词是唯一事实：min_edge / min_valid / max_valid / max_edge 四个阈值。
  越过 edge 边界  -> adversarial
  落在 valid 区间  -> valid
  夹在中间        -> edge
val 为空按 adversarial 处理。只做比较，不关心阈值从哪来，也不产出任何文案。
"""
from __future__ import annotations


def _evaluate_valid(val, thresholds: dict) -> str:
    """通用区间评价器，返回五区之一。
    thresholds: {"min_edge":.., "min_valid":.., "max_valid":.., "max_edge":..}
    """
    if val is None:
        return "adversarial"

    min_valid = thresholds["min_valid"]
    min_edge = thresholds["min_edge"]
    max_valid = thresholds["max_valid"]
    max_edge = thresholds["max_edge"]

    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_valid is not None and val < min_valid) or (max_valid is not None and val > max_valid):
        return "edge"
    return "valid"


_evaluate_valid.__contract__ = {
    "display_name": "区间评价",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"val": "待评价值", "thresholds": "四个阈值：min_edge/min_valid/max_valid/max_edge"},
    "emit": ["zone"],
    "depend_on": [],
    "rules": ["空值按 adversarial", "越 edge 记 adversarial，越 valid 记 edge"],
}


def _evaluate_valid_distribution(values, thresholds: dict) -> list:
    """区间分布统计：统计落在 5 个区间的数量与占比。"""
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


_evaluate_valid_distribution.__contract__ = {
    "display_name": "区间分布",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"values": "待统计的序列", "thresholds": "四个阈值"},
    "emit": ["bins"],
    "depend_on": [],
    "rules": ["空值不参与统计", "返回 5 个区间的 count 与 pct"],
}
