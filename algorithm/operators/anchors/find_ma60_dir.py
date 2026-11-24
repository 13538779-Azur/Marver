# -*- coding: utf-8 -*-
"""find_ma60_dir.py —— 第一步：找 A（d0-60），与 d0 的 ma60 价比较，判 up/down"""
from algorithm.operators.anchors.find_ma60_ab import ma60_col_of, ma60_value


def _anchor_ma60_dir(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    lookback_days = int(params.get("lookback_days", 60))

    empty = {"ma60_dir": None}

    if df is None or df.empty or d0_idx is None or d0_idx < lookback_days:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)
    d0_idx = int(d0_idx)

    a_idx = d0_idx - lookback_days
    a_val = ma60_value(df, a_idx, col)
    d0_val = ma60_value(df, d0_idx, col)
    if a_val is None or d0_val is None:
        return empty

    return {"ma60_dir": {
        "a_idx": a_idx,
        "a_val": round(a_val, 4),
        "d0_idx": d0_idx,
        "d0_val": round(d0_val, 4),
        "direction": "down" if a_val > d0_val else "up",
    }}


_anchor_ma60_dir.__contract__ = {
    "display_name": "ma60 判方向",
    "slot": "anchor.ma60_dir",
    "status": "draft",
    "guard": "empty",
    "params": {"lookback_days": "回溯窗口天数（默认 60）"},
    "emit": ["ma60_dir"],
    "depend_on": [],
    "rules": [
        "A = ma60[d0-lookback]",
        "A 价 > d0 价 → down；A 价 < d0 价 → up",
        "d0 的 ma60 价只在此处参与比较一次，不进入后续分支",
    ],
}
