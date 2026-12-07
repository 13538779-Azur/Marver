# -*- coding: utf-8 -*-
"""find_new_d0.py —— 寻找新一轮 D0（d2 之后的最低点）

时间轴（末根为最新）：

    [ d2 ]   [ 近期 recent_days 根 ∩ d2 之后 ]   末根
             在窗口内取最低

1 窗口 = 同时满足「在 d2 之后」「最近 recent_days 根」「不超过 prior_days 根」三者的交集
2 new_d0 = 窗口内最低价的一根，主输出 new_d0_date
3 new_d0_end_count = new_d0 到末根的序号，末根那根 = 1、往前递增

与 find_d0 同构：只做回溯口径，窗口随数据滑动整段重算。
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str


def _run(context, params):
    df = context.get("df")
    d2_idx = context.get("d2_idx")

    if df is None or df.empty or d2_idx is None:
        return {}

    df = df.reset_index(drop=True)

    prior_days = int(params["prior_days"])
    recent_days = int(params["recent_days"])

    end_pos = len(df) - 1
    start = max(
        int(d2_idx) + 1,
        end_pos - (recent_days - 1),
        end_pos - (prior_days - 1),
    )
    if start > end_pos:
        return {}

    seg = df.iloc[start:end_pos + 1]
    if seg.empty:
        return {}

    pos = int(seg["low"].idxmin())
    row = df.loc[pos]

    ma60 = None
    if "ma60" in df.columns and not pd.isna(row["ma60"]):
        ma60 = float(row["ma60"])

    return {
        "new_d0_idx": int(pos),
        "new_d0_date": format_date_to_str(row["date"]),
        "new_d0_close": float(row["close"]),
        "new_d0_ma60": ma60,
        "new_d0_end_count": int(end_pos - pos + 1),
    }


CONTRACT = {
    # ── 主干 8 键 ──
    "display_name": "寻找新一轮 D0",
    "slot": "find_new_d0",
    "run_mode": "prev_test",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["d2_idx"],
    "params": {
        "prior_days": {"type": "number", "desc": "远期窗口根数"},
        "recent_days": {"type": "number", "desc": "近期窗口根数（末尾不参与计算）"},
    },
    "emit": [
        {"key": "new_d0_idx", "label": "新 D0 位置"},
        {"key": "new_d0_date", "label": "新 D0 日期"},
        {"key": "new_d0_close", "label": "新 D0 收盘价"},
        {"key": "new_d0_ma60", "label": "新 D0 MA60"},
        {"key": "new_d0_end_count", "label": "新 D0 距末根数"},
    ],
}
