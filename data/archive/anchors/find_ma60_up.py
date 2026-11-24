# -*- coding: utf-8 -*-
"""find_ma60_up.py —— 分支2（上升）：B 取区间最低点，跌破 A 即 l，否则回溯"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of, ma60_value, to_point


def _anchor_ma60_up(context, params):
    df = context.get("df")
    ab = context.get("ma60_ab")

    empty = {"ma60_up": None}
    if df is None or ab is None:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)

    mid = df.iloc[ab["a_idx"] + 1: ab["d0_idx"]]
    if mid.empty:
        return empty

    b_idx = int(mid[col].idxmin())
    B_val = ma60_value(df, b_idx, col)
    if B_val is None:
        return empty

    l_idx = None
    via = ""

    if B_val < ab["a_val"]:
        l_idx, via = b_idx, "b"
    else:
        cur = ab["a_idx"]
        while cur > 0:
            curr_val, prev_val = ma60_value(df, cur, col), ma60_value(df, cur - 1, col)
            if curr_val is None or prev_val is None:
                cur -= 1
                continue
            if prev_val >= curr_val:
                l_idx, via = cur, "mono"
                break
            cur -= 1

    return {"ma60_up": {
        "from": ab["d0_idx"],
        "b_idx": b_idx, "b_val": round(B_val, 4), "b_point": to_point(df, b_idx, col),
        "reversal_l": to_point(df, l_idx, col),
        "via": via,
    }}


_anchor_ma60_up.__contract__ = {
    "display_name": "ma60 分支2（上升）",
    "slot": "anchor.ma60_up",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["ma60_up"],
    "depend_on": ["anchor.ma60_ab"],
    "rules": [
        "A<B：单调上升，从 A 向左走 i/i-1 循环，停点 = reversal_l",
        "A>=B：B 本身 = reversal_l",
        "出 l 后由编排以 l 为 d0 重走分支1",
    ],
}
