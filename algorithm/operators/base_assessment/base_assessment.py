# -*- coding: utf-8 -*-
"""base_assessment.py —— 基本面综合评估（算子）

读数：d0_close、code、summary（context 里的概要表整行）
计算：share_cap = float_share / 1e6；mkt_cap = share_cap * d0_close
评价：三个量各过一遍 evaluate_valid，得到 valid / edge / adversarial
阈值走 params_aux，主产物（股本、市值）不依赖阈值
"""
from __future__ import annotations

from algorithm.analysis.evaluate_valid import _evaluate_valid


def _base_assessment(context, params):
    d0_close = context.get("d0_close")
    code = context.get("code")
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    summary = context.get("summary") or {}
    float_share = summary.get("float_share")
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


_base_assessment.__contract__ = {
    "display_name": "基本面综合评估",
    "slot": "base_assessment",
    "params": {},
    "params_aux": {
        "share_cap_thresholds": {"type": "object", "desc": "股本阈值 dict：min_edge/min_valid/max_valid/max_edge"},
        "low_price_thresholds": {"type": "object", "desc": "低价阈值 dict"},
        "mkt_cap_thresholds": {"type": "object", "desc": "市值阈值 dict"},
    },
    "emit": ["share_cap", "mkt_cap"],
    "emit_aux": ["share_cap_zone", "low_price_zone", "mkt_cap_zone"],
    "depend_on": ["d0_close", "summary"],
    "calls": ["evaluate_valid"],
}
