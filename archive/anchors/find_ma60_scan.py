# -*- coding: utf-8 -*-
"""find_ma60_scan.py —— 第四步：单调时自 A 向左逐根比较 i / i-1，直到停止"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of, ma60_value, to_point


def _anchor_ma60_scan(context, params):
    df = context.get("df")
    mb = context.get("ma60_b")
    mm = context.get("ma60_mono")

    empty = {"ma60_scan": None}
    if df is None or mb is None or mm is None:
        return empty
    if not mm["mono"]:
        return {"ma60_scan": {"skipped": True, "reason": "not_mono", "stop_point": None}}

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)
    up = mb["direction"] == "up"

    stop_idx = None
    i = mb["a_idx"]
    while i > 0:
        cur, prev = ma60_value(df, i, col), ma60_value(df, i - 1, col)
        if cur is None or prev is None:
            i -= 1
            continue
        if (prev >= cur) if up else (prev <= cur):
            stop_idx = i
            break
        i -= 1

    return {"ma60_scan": {
        "direction": mb["direction"],
        "from_idx": mb["a_idx"],
        "stop_idx": int(stop_idx) if stop_idx is not None else None,
        "stop_point": to_point(df, stop_idx, col),
    }}


_anchor_ma60_scan.__contract__ = {
    "display_name": "ma60 单调回溯",
    "slot": "anchor.ma60_scan",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_scan"],
    "depend_on": ["anchor.ma60_b", "anchor.ma60_mono"],
    "rules": [
        "只在单调时执行；不单调则 skipped",
        "起点 i = A，逐根向左比较 ma60[i] 与 ma60[i-1]",
        "up：prev >= cur 时停（底）；down：prev <= cur 时停（顶）",
        "停点即该分支的交付点",
    ],
}
