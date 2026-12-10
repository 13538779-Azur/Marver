# -*- coding: utf-8 -*-
"""find_d1d2.py —— 以 d0 为界，左右各找最高点

时间轴（d0 由 find_d0 给出）：
    [ d0 左侧 back_days 根 ]   d0   [ d0 右侧至 end 全部 ]
    → d1                            → d2

1 d1 = d0 左侧 back_days 根内 high 的最高点，主输出为日期（d1_date）
2 d2 = d0 右侧至 end 全部内 high 的最高点，主输出为日期（d2_date）
3 索引仅作位置；gain 以 close 计算，d1 到 d0 为正、d0 到 d2 为正

只做回溯口径：窗口自 d0 向两侧截，窗口滑动后整段重算。
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")

    if df is None or df.empty:
        raise ValueError("❌ find_d1d2 入参 df 为空")
    if d0_idx is None:
        raise ValueError("❌ find_d1d2 缺少 d0_idx")
    if "back_days" not in params:
        raise ValueError("❌ 缺少参数：back_days")

    back = int(params["back_days"])
    d0 = int(d0_idx)

    df = df.copy().reset_index(drop=True)
    high = pd.to_numeric(df["high"], errors="coerce").tolist()
    close = pd.to_numeric(df["close"], errors="coerce").tolist()

    # d1：d0 左侧 back_days 根（不含 d0）
    a1 = max(d0 - back, 0)
    win1 = range(a1, d0)
    if not win1:
        raise ValueError("❌ find_d1d2: d0 左侧无可用K线")
    d1 = max(win1, key=lambda k: high[k])

    # d2：d0 右侧至 end（不含 d0）
    win2 = range(d0 + 1, len(df))
    if not win2:
        raise ValueError("❌ find_d1d2: d0 右侧无可用K线")
    d2 = max(win2, key=lambda k: high[k])

    return {
        "d1_idx": int(d1),
        "d1_date": format_date_to_str(df.loc[d1, "date"]),
        "d1_high": float(high[d1]),
        "d1_d0_days": int(d0 - d1),
        "d0_d1_gain": (close[d0] / close[d1] - 1) * 100,
        "d2_idx": int(d2),
        "d2_date": format_date_to_str(df.loc[d2, "date"]),
        "d2_high": float(high[d2]),
        "d2_d0_days": int(d2 - d0),
        "d0_d2_gain": (close[d2] / close[d0] - 1) * 100,
    }


CONTRACT = {
    "display_name": "寻找 D1/D2 锚点",
    "slot": "find_d1d2",
    "run_mode": "prev_test",
    "flow_verify": "main_pipeline",
    "reads": [
        {"table": "User_daily", "cols": ["date", "high", "close"], "where": "code"},
    ],
    "depend_on": ["d0_idx"],
    "params": {
        "back_days": {"type": "number", "desc": "d0 左侧回溯根数"},
    },
    "emit": [
        {"key": "d1_idx", "label": "D1 位置"},
        {"key": "d1_date", "label": "D1 日期"},
        {"key": "d1_high", "label": "D1 最高价"},
        {"key": "d1_d0_days", "label": "D1 距 D0"},
        {"key": "d0_d1_gain", "label": "D1 到 D0 累计"},
        {"key": "d2_idx", "label": "D2 位置"},
        {"key": "d2_date", "label": "D2 日期"},
        {"key": "d2_high", "label": "D2 最高价"},
        {"key": "d2_d0_days", "label": "D2 距 D0"},
        {"key": "d0_d2_gain", "label": "D0 到 D2 累计"},
    ],
}
