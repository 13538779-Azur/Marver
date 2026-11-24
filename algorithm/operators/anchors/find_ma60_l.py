# -*- coding: utf-8 -*-
"""find_ma60_l.py —— 上升分支收口：不单调取 B，单调取回溯停点"""
def _anchor_ma60_l(context, params):
    mb = context.get("ma60_b")
    mm = context.get("ma60_mono")
    ms = context.get("ma60_scan")

    empty = {"ma60_l": None}
    if mb is None or mm is None or ms is None:
        return empty

    if mm["mono"]:
        l_point = ms["stop_point"]
        via = "mono"
    else:
        l_point = mb["b_point"]
        via = "b"

    return {"ma60_l": {
        "reversal_l": l_point,
        "via": via,
    }}


_anchor_ma60_l.__contract__ = {
    "display_name": "ma60 出 l（上升）",
    "slot": "anchor.ma60_l",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_l"],
    "depend_on": ["anchor.ma60_b", "anchor.ma60_mono", "anchor.ma60_scan"],
    "rules": [
        "不单调：l = B",
        "单调：l = 回溯停点",
        "只做收口，不取点",
    ],
}
