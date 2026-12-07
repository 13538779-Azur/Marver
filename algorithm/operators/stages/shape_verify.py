# -*- coding: utf-8 -*-
"""shape_verify.py —— d0 前后 ma60 三点形态（ABC）

以 shape_verify_days 为对称窗口，越界截断：

    A = ma60[max(d0 - days, 0)]     B = ma60[d0]     C = ma60[min(d0 + days, n-1)]

三点任两值相等 → 抛错。否则：

    B < C 且 A < B  → mono_up          拐点不在此区间
    B < C 且 A > B  → ma60_shape_V     ｜拐点 ma60_turn_V = [A..C] 最小
    B > C 且 A > B  → mono_down        拐点不在此区间
    B > C 且 A < B  → ma60_shape_A     ｜拐点 ma60_turn_A = [A..C] 最大

role: 只做形态定义，判 d0 前后 ma60 是单调还是中间拐了
not_do: 不做极值修正（归 shape_refine）、不改 context、不落盘
surface: _run(context, params)
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str

KEYS = ("shape_turn_type", "shape_turn_idx", "shape_turn_date", "shape_turn_ma60", "shape_verify_label")


def _empty() -> dict:
    return {k: None for k in KEYS}


NO_TURN = {"shape_turn_type": None, "shape_turn_idx": None,
           "shape_turn_date": None, "shape_turn_ma60": None}


def _col(df):
    if "ma60" in df.columns:
        return "ma60"
    if "MA60" in df.columns:
        return "MA60"
    return None


def _series(df, col) -> list:
    return [float(df.loc[k, col]) for k in range(len(df))]


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")

    if df is None or df.empty:
        raise ValueError("❌ shape_verify 入参 df 为空")
    if d0_idx is None:
        raise ValueError("❌ shape_verify 缺少 d0_idx")
    if "shape_verify_days" not in params:
        raise ValueError("❌ 缺少参数：shape_verify_days")

    days = int(params["shape_verify_days"])

    df = df.copy().reset_index(drop=True)
    col = _col(df)
    if col is None:
        raise ValueError("❌ shape_verify 数据中没有 ma60 列")

    n = len(df)
    d0 = int(d0_idx)
    a_i = max(d0 - days, 0)
    c_i = min(d0 + days, n - 1)

    m = _series(df, col)
    A, B, C = m[a_i], m[d0], m[c_i]

    if A == B or B == C or A == C:
        raise ValueError(f"❌ shape_verify 三点存在相等：A={A} B={B} C={C}")

    if B < C:
        if A < B:
            return {"shape_verify_label": "mono_up", **NO_TURN}
        lab = "ma60_shape_V"
        turn_type = "ma60_turn_V"
        turn = min(range(a_i, c_i + 1), key=lambda k: m[k])
    else:
        if A > B:
            return {"shape_verify_label": "mono_down", **NO_TURN}
        lab = "ma60_shape_A"
        turn_type = "ma60_turn_A"
        turn = max(range(a_i, c_i + 1), key=lambda k: m[k])

    v = float(df.loc[turn, col])
    return {
        "shape_verify_label": lab,
        "shape_turn_type": turn_type,
        "shape_turn_idx": int(turn),
        "shape_turn_date": format_date_to_str(df.loc[turn, "date"]),
        "shape_turn_ma60": None if pd.isna(v) else v,
    }


CONTRACT = {
    # ── 主干 8 键 ──
    "display_name": "d0 前后 ma60 形态",
    "slot": "shape_verify",
    "run_mode": "fore_cast",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {
        "shape_verify_days": {"type": "number", "desc": "对称窗口天数（A=d0-天，C=d0+天）"},
    },
    "emit": [
        {"key": "shape_turn_type", "label": "拐点类型"},
        {"key": "shape_turn_idx", "label": "拐点位置"},
        {"key": "shape_turn_date", "label": "拐点日期"},
        {"key": "shape_turn_ma60", "label": "拐点 MA60"},
        {"key": "shape_verify_label", "label": "三点形态"},
    ],
}
