# -*- coding: utf-8 -*-
"""derived_indicators.py —— 衍生指标

基于基础指标的二次计算：区间收益、运行天数、日均。
契约：一个函数一份，绑在函数身上。
"""
import pandas as pd


def _cum_return(df: pd.DataFrame, start_idx, end_idx) -> float:
    """计算 start_idx → end_idx 的累计收益率。
    返回百分数口径：5.2 表示 5.2%，不是 0.052。
    保留 2 位小数；start_idx/end_idx 缺失或相等时返回 None。
    """
    if start_idx is None or end_idx is None or end_idx == start_idx:
        return None
    start_close = float(df.loc[start_idx, 'close'])
    end_close = float(df.loc[end_idx, 'close'])
    return round((end_close / start_close - 1) * 100, 2)


_cum_return.__contract__ = {
    "display_name": "区间累计收益",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"start_idx": "区间起点", "end_idx": "区间终点"},
    "emit": ["cum_return"],
    "depend_on": [],
    "rules": ["百分数口径", "区间无效返回 None"],
}


def _run_days(df: pd.DataFrame, start_idx, end_idx) -> int:
    """计算 start_idx 到 end_idx 的运行天数（取整数）。"""
    if start_idx is None or end_idx is None:
        return 0
    return int(end_idx - start_idx)


_run_days.__contract__ = {
    "display_name": "区间运行天数",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"start_idx": "区间起点", "end_idx": "区间终点"},
    "emit": ["run_days"],
    "depend_on": [],
    "rules": ["取整数天数"],
}


def _avg_daily_return(df: pd.DataFrame, start_idx, end_idx) -> float:
    """计算区间内的日均收益率。
    返回百分数口径，保留 2 位小数。
    计算公式 = _cum_return / _run_days。
    当运行天数 <= 0 时返回 0.0。
    """
    days = _run_days(df, start_idx, end_idx)
    if days <= 0:
        return 0.0
    cum_ret = _cum_return(df, start_idx, end_idx)
    if cum_ret is None:
        return 0.0
    return round(cum_ret / days, 2)


_avg_daily_return.__contract__ = {
    "display_name": "区间日均收益",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"start_idx": "区间起点", "end_idx": "区间终点"},
    "emit": ["avg_daily_return"],
    "depend_on": ["_run_days", "_cum_return"],
    "rules": ["百分数口径", "天数 <= 0 返回 0.0"],
}
