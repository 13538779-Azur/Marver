# -*- coding: utf-8 -*-
"""_cum_return.py —— 累计收益率纯函数"""
import pandas as pd


def cum_return(df: pd.DataFrame, start_idx, end_idx):
    """计算 start_idx → end_idx 的累计收益率。

    返回百分数口径：5.2 表示 5.2%，不是 0.052。
    start_idx/end_idx 缺失或相等时返回 None。
    """
    if start_idx is None or end_idx is None or end_idx == start_idx:
        return None
    start_close = float(df.loc[start_idx, 'close'])
    end_close = float(df.loc[end_idx, 'close'])
    return round((end_close / start_close - 1) * 100, 2)
