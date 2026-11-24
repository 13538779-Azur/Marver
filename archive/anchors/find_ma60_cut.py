# -*- coding: utf-8 -*-
"""find_ma60_cut.py —— 收口：不单调取 B，单调取回溯停点（上涨/下降共用）"""
def _anchor_ma60_cut(context, params):
    mb = context.get("ma60_b")
    mm = context.get("ma60_mono")
    ms = context.get("ma60_scan")

    empty = {"ma60_cut": None}
    if mb is None or mm is None or ms is None:
        return empty

    if mm["mono"]:
        point, via = ms["stop_point"], "mono"
    else:
        point, via = mb["b_point"], "b"

    return {"ma60_cut": {
        "direction": mb["direction"],
        "ref_idx": mb["d0_idx"],
        "point": point,
        "via": via,
    }}


_anchor_ma60_cut.__contract__ = {
    "display_name": "ma60 收口点",
    "slot": "anchor.ma60_cut",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_cut"],
    "depend_on": ["anchor.ma60_b", "anchor.ma60_mono", "anchor.ma60_scan"],
    "rules": [
        "不单调：交付点 = B",
        "单调：交付点 = 回溯停点",
        "上涨流程的交付点记作 reversal_l，下降流程的交付点记作 reversal_h",
    ],
}
