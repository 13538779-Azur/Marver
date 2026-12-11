# -*- coding: utf-8 -*-
"""kline_candle.py —— 原始K线编号（基础函数）[calculators]

role: 按日期正序编号 idx，并把 start_idx/end_idx 置为 idx（长度 1 的区间），供画图与上层定位
not_do: 不取数、不判包含、不做方向处理、不改 OHLC；要求 df 已含 date/open/high/low/close
surface: kline_candle(df) -> df
debt: 无
"""
import pandas as pd


def kline_candle(df: pd.DataFrame) -> pd.DataFrame:
    """原始K线：按日期正序编号 idx，start_idx == end_idx == idx（长度 1 的区间）。"""
    df = df.sort_values("date").reset_index(drop=True)
    df["idx"] = range(len(df))
    df["start_idx"] = df["idx"]
    df["end_idx"] = df["idx"]
    return df


kline_candle.__contract__ = {
    "display_name": "原始K线",
    "slot": "",
    "params": {},
    "emit": ["idx", "start_idx", "end_idx"],
    "depend_on": [],
    "rules": ["纯函数，不进 DAG", "供画图与上层定位；需 df 已含 date/open/high/low/close"],
}
