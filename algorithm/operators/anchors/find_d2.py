# -*- coding: utf-8 -*-
"""find_d2.py —— 寻找 D2 锚点（d0 之后的最大涨幅点）

时间轴（末根为最新）：

[ d0 ]  [ 前瞻窗口 max_forward_days 根 ]
起点       在窗口内取收盘最高

1 D2 = d0 之后窗口内收盘价最高的一根，主输出 d2_date
2 d0_d2_gain = d0 → D2 的累计涨幅（百分数口径）
3 与 find_d5 同口径改名：老字段 d5_* / d0_d5_gain 一律换成 d2_* / d0_d2_gain

只做前瞻口径：窗口自 d0 向后截，d0 自身不参与候选。
"""
import pandas as pd

from algorithm.calculators.indicators.derived_indicators import _cum_return
from infra.support.tools.time_utils import format_date_to_str


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")

    if df is None or df.empty:
        return {}
    if d0_idx is None:
        raise ValueError("流程错：d0_idx 未就绪")

    df = df.reset_index(drop=True)
    df["close"] = pd.to_numeric(df["close"], errors="coerce")

    max_forward_days = int(params["max_forward_days"])
    d0_idx = int(d0_idx)

    lo = d0_idx + 1
    hi = min(len(df), lo + max_forward_days)
    if lo >= hi:
        return {}

    scope = df.iloc[lo:hi].dropna(subset=["close"])
    if scope.empty:
        return {}

    d2_idx = int(scope["close"].idxmax())
    return {
        "d2_idx": d2_idx,
        "d2_date": format_date_to_str(df.loc[d2_idx, "date"]),
        "d2_close": round(float(df.loc[d2_idx, "close"]), 4),
        "d0_d2_gain": _cum_return(df, d0_idx, d2_idx),
    }


CONTRACT = {
    # ── 主干 7 键 ──
    "display_name": "寻找 D2 锚点",
    "slot": "find_d2",
    "run_mode": "fore_cast",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {
        "max_forward_days": {"type": "number", "desc": "前瞻窗口根数"},
    },
    "emit": [
        {"key": "d2_idx", "label": "D2 位置"},
        {"key": "d2_date", "label": "D2 日期"},
        {"key": "d2_close", "label": "D2 收盘价"},
        {"key": "d0_d2_gain", "label": "D0 到 D2 累计"},
    ],

    # ── 可选块 3 键 ──
    "calls": ["cum_return"],
    "rules": [
        "窗口 = d0 之后 max_forward_days 根，d0 本身不参与候选",
        "D2 取窗口内收盘价最高的一根",
        "d0 之后无数据或窗口全空时返回 {}",
    ],
}
