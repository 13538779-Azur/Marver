# -*- coding: utf-8 -*-
"""find_ma60_ab.py —— S1 取点：A = ma60[d0-60]，C = ma60[d0]，B = 区间按方向极值，判方向"""
import pandas as pd

from infra.contracts.tools.time_utils import format_date_to_str


def ma60_col_of(df):
    return 'ma60' if 'ma60' in df.columns else 'MA60'


def ma60_value(df, i, col=None):
    if i is None or i < 0 or i >= len(df):
        return None
    col = col or ma60_col_of(df)
    try:
        v = float(df.loc[i, col])
    except Exception:
        return None
    return None if pd.isna(v) else v


def scan_top(df, start, col=None):
    """向左找顶：左边更高就继续，直到不再更高。"""
    col = col or ma60_col_of(df)
    i = int(start)
    while i > 0:
        cur, prev = ma60_value(df, i, col), ma60_value(df, i - 1, col)
        if cur is None or prev is None:
            i -= 1
            continue
        if cur < prev:
            i -= 1
            continue
        return i
    return None


def scan_bottom(df, start, col=None):
    """向左找底：左边更低就继续，直到不再更低。"""
    col = col or ma60_col_of(df)
    i = int(start)
    while i > 0:
        cur, prev = ma60_value(df, i, col), ma60_value(df, i - 1, col)
        if cur is None or prev is None:
            i -= 1
            continue
        if cur > prev:
            i -= 1
            continue
        return i
    return None


def to_point(df, idx, col=None):
    if idx is None:
        return None
    col = col or ma60_col_of(df)
    return {
        "idx": int(idx),
        "date": format_date_to_str(df.loc[idx, 'date']),
        "ma60": round(float(df.loc[idx, col]), 4),
    }


def _anchor_ma60_ab(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    lookback_days = int(params.get("lookback_days", 60))

    empty = {"ma60_ab": None}

    if df is None or df.empty or d0_idx is None or d0_idx < lookback_days:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)
    d0_idx = int(d0_idx)

    a_idx = d0_idx - lookback_days
    A_val = ma60_value(df, a_idx, col)
    c_override = context.get("c_val_override")
    C_val = float(c_override) if c_override is not None else ma60_value(df, d0_idx, col)
    if A_val is None or C_val is None:
        return empty

    return {"ma60_ab": {
        "d0_idx": d0_idx,
        "a_idx": a_idx, "a_val": round(A_val, 4),
        "c_val": round(C_val, 4),
        "direction": "down" if A_val > C_val else "up",
    }}


_anchor_ma60_ab.__contract__ = {
    "display_name": "ma60 取点判方向",
    "slot": "anchor.ma60_ab",
    "status": "draft",
    "guard": "empty",
    "params": {"lookback_days": "回溯窗口天数（默认 60）"},
    "emit": ["ma60_ab"],
    "depend_on": [],
    "rules": [
        "A = ma60[d0-lookback]，C = ma60[d0]",
        "A>C 为下降，A<C 为上升",
        "本算子不取 B：B 的取法归各分支（分支1 取区间最高点、分支2 取区间最低点）",
    ],
}
