# -*- coding: utf-8 -*-
"""find_ma60_mono.py —— 第三步：判 A/B 是否单调"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of


def _anchor_ma60_mono(context, params):
    mb = context.get("ma60_b")

    empty = {"ma60_mono": None}
    if mb is None:
        return empty

    if mb["direction"] == "up":
        mono = mb["a_val"] < mb["b_val"]
    else:
        mono = mb["a_val"] > mb["b_val"]

    return {"ma60_mono": {
        "direction": mb["direction"],
        "a_val": mb["a_val"], "b_val": mb["b_val"],
        "mono": mono,
    }}


_anchor_ma60_mono.__contract__ = {
    "display_name": "ma60 判单调",
    "slot": "anchor.ma60_mono",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_mono"],
    "depend_on": ["anchor.ma60_b"],
    "rules": [
        "down：A > B → 单调",
        "up：A < B → 单调",
        "只判单调，不取点",
    ],
}
