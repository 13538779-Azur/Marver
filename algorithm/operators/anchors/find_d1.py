# -*- coding: utf-8 -*-
"""find_d1.py —— D1 锚点：A-B-C 双窗口极值对抗"""
import pandas as pd

from algorithm.calculators.indicators.derived_indicators import _cum_return
from infra.support.tools.time_utils import format_date_to_str


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")

    # 窗口期，默认60
    lookback_days = int(params["lookback_days"])

    if df is None or df.empty or d0_idx is None or d0_idx < lookback_days:
        return {"main_class": "unknown", "reason": "D0之前数据不足"}

    df = df.copy()
    ma60_col = 'ma60' if 'ma60' in df.columns else 'MA60'

    A_val = float(df.loc[d0_idx - lookback_days, ma60_col])
    C_val = float(df.loc[d0_idx, ma60_col])

    if pd.isna(A_val) or pd.isna(C_val):
        return {"main_class": "unknown", "reason": "MA60 缺失"}

    # 提取 A 和 C 之间的区间数据
    interval = df.iloc[d0_idx - (lookback_days - 1): d0_idx]

    d1_idx = None
    reason = ""
    main_class = ""

    if A_val > C_val:
        main_class = "V_reversal"
        max_b_val = float(interval[ma60_col].max())
        idx_max_b = interval[ma60_col].idxmax()

        if max_b_val > A_val:
            # 突破了A，真反抗，高点即D1
            d1_idx = idx_max_b
            reason = "A>C, 区间最高点突破A (真反抗高点)"
        else:
            # 没突破A，纯单边阴跌，继续回溯找企稳点
            reason = "A>C, 单边阴跌无反抗 (继续回溯)"
            curr_idx = d0_idx - lookback_days
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, ma60_col])
                prev_val = float(df.loc[curr_idx - 1, ma60_col])
                if prev_val <= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1
    else:
        main_class = "Up_trend"
        min_b_val = float(interval[ma60_col].min())
        idx_min_b = interval[ma60_col].idxmin()

        if min_b_val < A_val:
            # 跌破了A，真砸坑，低点即D1
            d1_idx = idx_min_b
            reason = "A<C, 区间最低点跌破A (真砸坑低点)"
        else:
            # 没跌破A，纯单边狂涨，继续回溯找拐头点
            reason = "A<C, 单边狂涨未跌破A (继续回溯)"
            curr_idx = d0_idx - lookback_days
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, ma60_col])
                prev_val = float(df.loc[curr_idx - 1, ma60_col])
                if prev_val >= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1

    if d1_idx is None:
        return {"main_class": main_class, "reason": reason + " (未找到拐点)"}

    return {
        "d1_idx": d1_idx,
        "d1_date": format_date_to_str(df.loc[d1_idx, 'date']),
        "d1_ma60": float(df.loc[d1_idx, ma60_col]),
        "d1_d0_days": int(d0_idx - d1_idx),
        "main_class": main_class,
        "reason": reason,
        "d0_d1_gain": _cum_return(df, d1_idx, d0_idx)
    }


CONTRACT = {
    "display_name": "寻找 D1 锚点",
    "slot": "find_d1",
    "run_mode": "prev_test",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {"lookback_days": {"type": "number", "desc": "回溯窗口天数"}},
    "emit": [
        {"key": "d1_idx", "label": "D1 位置"},
        {"key": "d1_date", "label": "D1 日期"},
        {"key": "d1_ma60", "label": "D1 MA60"},
        {"key": "d1_d0_days", "label": "D1 距 D0"},
        {"key": "main_class", "label": "方向类别"},
        {"key": "d0_d1_gain", "label": "D1 到 D0 累计"},
    ],
    "rules": [
        "A = d0 前 lookback_days 处的 ma60，C = d0 处的 ma60",
        "A>C：区间最高点突破 A 则 D1 取该高点，否则向左回溯找 ma60 企稳点",
        "A<C：区间最低点跌破 A 则 D1 取该低点，否则向左回溯找 ma60 拐头点",
        "d0 之前不足 lookback_days 或 ma60 缺失时返回 unknown",
    ],
}
