# -*- coding: utf-8 -*-
"""base_assessment.py —— 基本面综合评估（算子）

读数：d0_close、code、概要.float_share（由 reads 声明，runner 统一读）
计算：share_cap = float_share / 1e6；mkt_cap = share_cap * d0_close
评价：三个量各过一遍 evaluate_valid，得到 valid / edge / adversarial
阈值走 params_aux，主产物（股本、市值）不依赖阈值
"""
from __future__ import annotations

from algorithm.analysis.evaluate_valid import _evaluate_valid


def _run(context, params):
    d0_close = context.get("d0_close")
    code = context.get("code")
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    float_share = context.get("概要.float_share")
    if float_share is None:
        raise ValueError(f"❌ 概要表没有流通股本：{code}")
    float_share = float(float_share)

    aux = params.get("aux") or {}
    for k in ("share_cap_thresholds", "low_price_thresholds", "mkt_cap_thresholds"):
        if k not in aux:
            raise ValueError(f"❌ 缺少阈值：params_aux.{k}")

    share_cap = round(float_share / 1e6, 4)
    mkt_cap = round(share_cap * d0_close, 2)

    return {
        "share_cap": share_cap,
        "mkt_cap": mkt_cap,
        "share_cap_zone": _evaluate_valid(share_cap, aux["share_cap_thresholds"]),
        "low_price_zone": _evaluate_valid(d0_close, aux["low_price_thresholds"]),
        "mkt_cap_zone": _evaluate_valid(mkt_cap, aux["mkt_cap_thresholds"]),
    }


CONTRACT = {
    # ── 主干 7 键 ──
    "display_name": "基本面综合评估",
    "slot": "base_assessment",
    "run_mode": "prev_test",
    "reads": [
        {"table": "概要", "cols": ["float_share"], "where": "code"},
    ],
    "depend_on": ["d0_close"],
    "params": {},
    "emit": [
        {"key": "share_cap", "label": "流通股本"},
        {"key": "mkt_cap", "label": "总市值"},
    ],

    # ── 可选块 3 键 ──
    "calls": ["evaluate_valid"],
    "params_aux": {
        "share_cap_thresholds": {"type": "object", "desc": "股本阈值",
            "default": {"min_edge": 1, "min_valid": 3, "max_valid": 12, "max_edge": 24}},
        "low_price_thresholds": {"type": "object", "desc": "低价阈值",
            "default": {"min_edge": 2, "min_valid": 2.5, "max_valid": 25, "max_edge": 30}},
        "mkt_cap_thresholds": {"type": "object", "desc": "市值阈值",
            "default": {"min_edge": 3, "min_valid": 10, "max_valid": 60, "max_edge": 120}},
    },
    "emit_aux": [
        {"key": "share_cap_zone", "label": "股本档位"},
        {"key": "low_price_zone", "label": "低价档位"},
        {"key": "mkt_cap_zone", "label": "市值档位"},
    ],
}
