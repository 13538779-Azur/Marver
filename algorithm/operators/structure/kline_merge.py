# -*- coding: utf-8 -*-
"""kline_merge.py —— K线包含处理

缠论第一步：把存在包含关系的相邻K线合并为一根，消除包含后再识别分型。
方向由前一对非包含K线决定：
    向上  high 取高者、low 取高者
    向下  low  取低者、high 取低者
合并后K线的 date/orig_idx 取极值所在那根（相等取后一根），供后续分型定位回原始序列。

输入 context["df"]：需含 date / high / low 三列。
输出 merged_bars：list[{orig_idx, date, high, low}]，已按时间正序、无包含关系。
"""
import pandas as pd


CONTRACT = {
    "display_name": "K线包含处理",
    "slot": "kline_merge",
    "run_mode": "prev_test",
    "flow_verify": "main_pipeline",
    "reads": [
        {"table": "User_daily", "cols": ["date", "high", "low"], "where": "code"},
    ],
    "depend_on": [],
    "params": {},
    "emit": [
        {"key": "merged_bars", "label": "合并后K线序列"},
        {"key": "merged_count", "label": "合并后K线根数"},
    ],
}


def _run(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    bars = _extract(df)
    merged = _merge(bars)
    return {
        "merged_bars": merged,
        "merged_count": len(merged),
    }


def _extract(frame):
    """df -> list[{orig_idx, date, high, low}]，正序；日期与数值一次性向量化。"""
    frame = frame.reset_index(drop=True)
    dates = pd.to_datetime(frame["date"]).dt.strftime("%Y-%m-%d").tolist()
    highs = frame["high"].astype(float).tolist()
    lows = frame["low"].astype(float).tolist()
    return [{"orig_idx": i, "date": dates[i], "high": highs[i], "low": lows[i]}
            for i in range(len(dates))]


def _is_contain(a, b):
    """a 与 b 是否存在包含关系。"""
    return (a["high"] >= b["high"] and a["low"] <= b["low"]) or \
           (b["high"] >= a["high"] and b["low"] <= a["low"])


def _combine(a, b, direction):
    """按方向合并 a、b，返回新 bar。"""
    if direction == "up":
        high = max(a["high"], b["high"])
        low = max(a["low"], b["low"])
        pick = a if a["high"] >= b["high"] else b      # 高点相等取后一根 b
    else:
        high = min(a["high"], b["high"])
        low = min(a["low"], b["low"])
        pick = a if a["low"] <= b["low"] else b        # 低点相等取后一根 b
    return {
        "orig_idx": pick["orig_idx"],
        "date": pick["date"],
        "high": high,
        "low": low,
    }


def _merge(bars):
    if not bars:
        return []
    out = [bars[0]]
    direction = None
    for bar in bars[1:]:
        last = out[-1]
        if _is_contain(last, bar):
            if direction is None:
                direction = "up" if bar["high"] > last["high"] else "down"
            out[-1] = _combine(last, bar, direction)
        else:
            direction = "up" if bar["high"] > last["high"] else "down"
            out.append(bar)
    return out
