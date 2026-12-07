# -*- coding: utf-8 -*-
"""find_d2.py —— D2 锚点：以 ma60 拐点为基准，向左找日线极值

前提：ma60 滞后于日线。
    取 shape_verify 的 end（右侧最靠右的 ma60 拐点）
    以该拐点日为右端，向左 back_days 根为窗口
    拐点是 low → 窗口内最低收盘价；是 high → 窗口内最高收盘价 → d2

role: 把右侧 ma60 拐点换算成日线级别的极值锚点
not_do: 不判形态、不找 ma60 拐点（归 shape_verify）、不落盘
surface: _run(context, params)
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    highs = context.get("ma60_pivot_high") or []
    lows = context.get("ma60_pivot_low") or []

    if df is None or df.empty:
        raise ValueError("❌ find_d2 入参 df 为空")
    if d0_idx is None:
        raise ValueError("❌ find_d2 缺少 d0_idx")
    if not highs and not lows:
        raise ValueError("❌ find_d2 缺少 shape_verify 的拐点")
    if "back_days" not in params:
        raise ValueError("❌ 缺少参数：back_days")

    back = int(params["back_days"])

    df = df.copy().reset_index(drop=True)
    close = pd.to_numeric(df["close"], errors="coerce").tolist()

    pts = [("high", p) for p in highs] + [("low", p) for p in lows]
    pts.sort(key=lambda x: x[1]["idx"])
    kind, end = pts[-1]
    e_idx = int(end["idx"])

    a = max(e_idx - back, 0)
    win = range(a, e_idx + 1)
    if kind == "low":
        best = min(win, key=lambda k: close[k])
    else:
        best = max(win, key=lambda k: close[k])

    d0 = int(d0_idx)
    return {
        "d2_idx": int(best),
        "d2_date": format_date_to_str(df.loc[best, "date"]),
        "d2_close": close[best],
        "d2_d0_days": int(best - d0),
        "d2_class": kind,
        "d0_d2_gain": (close[best] / close[d0] - 1) * 100,
    }


CONTRACT = {
    "display_name": "寻找 D2 锚点",
    "slot": "find_d2",
    "run_mode": "fore_cast",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["ma60_pivot_high", "ma60_pivot_low"],
    "params": {
        "back_days": {"type": "number", "desc": "从 ma60 拐点向左回溯的根数"},
    },
    "emit": [
        {"key": "d2_idx", "label": "D2 位置"},
        {"key": "d2_date", "label": "D2 日期"},
        {"key": "d2_close", "label": "D2 收盘"},
        {"key": "d2_d0_days", "label": "D2 距 D0"},
        {"key": "d2_class", "label": "拐点类型"},
        {"key": "d0_d2_gain", "label": "D0 到 D2 累计"},
    ],
}
