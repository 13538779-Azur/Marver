# -*- coding: utf-8 -*-
"""find_ma60_b.py —— 第二步：在 (A, d0) 之间取极值；down 取最高点，up 取最低点"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of, ma60_value, to_point


def _anchor_ma60_b(context, params):
    df = context.get("df")
    md = context.get("ma60_dir")

    empty = {"ma60_b": None}
    if df is None or md is None:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)

    mid = df.iloc[md["a_idx"] + 1: md["d0_idx"]]
    if mid.empty:
        return empty

    if md["direction"] == "up":
        b_idx = int(mid[col].idxmin())
    else:
        b_idx = int(mid[col].idxmax())

    b_val = ma60_value(df, b_idx, col)
    if b_val is None:
        return empty

    return {"ma60_b": {
        "direction": md["direction"],
        "a_idx": md["a_idx"], "a_val": md["a_val"],
        "d0_idx": md["d0_idx"],
        "b_idx": b_idx, "b_val": round(b_val, 4),
        "b_point": to_point(df, b_idx, col),
    }}


_anchor_ma60_b.__contract__ = {
    "display_name": "ma60 取 B",
    "slot": "anchor.ma60_b",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_b"],
    "depend_on": ["anchor.ma60_dir"],
    "rules": [
        "区间为 (A, d0)，两端不含",
        "down：B = 区间最高点；up：B = 区间最低点",
        "只取点，不做 A/B 比较",
    ],
}
