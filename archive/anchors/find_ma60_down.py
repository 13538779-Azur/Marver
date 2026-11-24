# -*- coding: utf-8 -*-
"""find_ma60_down.py —— 分支1（下降，标准流程）：B 取区间最高点，突破 A 即 h，否则回溯"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of, ma60_value, to_point


def _anchor_ma60_down(context, params):
    df = context.get("df")
    ab = context.get("ma60_ab")

    empty = {"ma60_down": None}
    if df is None or ab is None:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)

    mid = df.iloc[ab["a_idx"] + 1: ab["d0_idx"]]
    if mid.empty:
        return empty

    b_idx = int(mid[col].idxmax())
    B_val = ma60_value(df, b_idx, col)
    if B_val is None:
        return empty

    h_idx = None
    via = ""

    if B_val > ab["a_val"]:
        h_idx, via = b_idx, "b"
    else:
        cur = ab["a_idx"]
        while cur > 0:
            curr_val, prev_val = ma60_value(df, cur, col), ma60_value(df, cur - 1, col)
            if curr_val is None or prev_val is None:
                cur -= 1
                continue
            if prev_val <= curr_val:
                h_idx, via = cur, "mono"
                break
            cur -= 1

    return {"ma60_down": {
        "from": ab["d0_idx"],
        "b_idx": b_idx, "b_val": round(B_val, 4), "b_point": to_point(df, b_idx, col),
        "reversal_h": to_point(df, h_idx, col),
        "via": via,
    }}


_anchor_ma60_down.__contract__ = {
    "display_name": "ma60 分支1（下降）",
    "slot": "anchor.ma60_down",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_down"],
    "depend_on": ["anchor.ma60_ab"],
    "rules": [
        "A>B：单调下降，从 A 向左走 i/i-1 循环，停点 = reversal_h",
        "A<=B：B 本身 = reversal_h",
        "标准流程，可被分支2 以 reversal_l 重跑",
    ],
}
