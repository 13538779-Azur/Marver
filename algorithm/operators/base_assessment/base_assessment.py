# -*- coding: utf-8 -*-
"""base_assessment.py —— 基本面综合评估（算子）

读数：d0_close、float_share（都从 context 取，不查库）
计算：share_cap = float_share / 1e6；mkt_cap = share_cap * d0_close
评价：三个量各过一遍 evaluate_zone，得到 valid / edge / adversarial
"""
from __future__ import annotations

from algorithm.calculators.analysis.evaluate_zone import _evaluate_zone


def _base_assessment(context, params):
    d0_close = context.get("d0_close")
    code = context.get("code")
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    float_share = context.get("float_share")
    if float_share is None:
        raise ValueError(f"❌ 缺少输入：需要 float_share（{code}）")

    share_cap = round(float(float_share) / 1e6, 4)
    mkt_cap = round(share_cap * d0_close, 2)

    share_cap_zone = _evaluate_zone(share_cap, params["share_cap"])
    low_price_zone = _evaluate_zone(d0_close, params["low_price"])
    mkt_cap_zone = _evaluate_zone(mkt_cap, params["mkt_cap"])

    return {
        "share_cap": share_cap,
        "mkt_cap": mkt_cap,
        "low_price": d0_close,
        "share_cap_zone": share_cap_zone,
        "low_price_zone": low_price_zone,
        "mkt_cap_zone": mkt_cap_zone,
    }


_base_assessment.__contract__ = {
    "display_name": "基本面综合评估",
    "slot": "base_assessment.basic",
    "status": "draft",
    "guard": "raise",
    "params": {
        "share_cap": "股本阈值 dict：min_edge/min_valid/max_valid/max_edge",
        "low_price": "低价阈值 dict",
        "mkt_cap": "市值阈值 dict",
    },
    "emit": ["share_cap", "mkt_cap", "low_price",
             "share_cap_zone", "low_price_zone", "mkt_cap_zone"],
    "depend_on": ["_evaluate_zone"],
    "rules": ["不查库：float_share 由 context 提供", "zone 三态 valid/edge/adversarial"],
}
