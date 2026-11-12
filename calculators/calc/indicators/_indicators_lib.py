# -*- coding: utf-8 -*-
"""_indicators_lib.py —— 基础指标纯函数库

纯数学计算：公式 + round + 组内 shift + 一字板置0。
不做：数据补齐、格式转换/写库、异常兜底。
前提：df 已按 (代码,日期) 排序、源列齐备；缺源列直接 KeyError。
"""
import pandas as pd
import numpy as np


def calc_daily_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 4 列：换手率TR、TP、daily_return、amplitude。"""
    missing = {'code', 'volume', 'float_share', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_daily_indicators 缺少源列: {missing}')

    if overwrite or 'turnover_ratio' not in df.columns:
        df['turnover_ratio'] = (df['volume'] / df['float_share'].replace(0, np.nan)).round(3)

    if overwrite or 'typical_price' not in df.columns:
        df['typical_price'] = ((df['high'] + df['low'] + df['close']) / 3).round(4)

    prev_close = df.groupby('code', sort=False)['close'].shift(1)

    if overwrite or 'daily_return' not in df.columns:
        df['daily_return'] = ((df['close'] / prev_close - 1) * 100).round(2)

    if overwrite or 'amplitude' not in df.columns:
        df['amplitude'] = ((df['high'] - df['low']) / prev_close * 100).round(2)

    return df


def calc_ta3_ta5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 TA3/TA5 —— 换手率TR 的 3/5 日滚动均值，round(3)。"""
    missing = {'code', 'turnover_ratio'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_ta3_ta5 缺少源列: {missing}')
    for n, col in [(3, 'turnover_ma3'), (5, 'turnover_ma5')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['turnover_ratio']
                       .transform(lambda x, n=n: x.rolling(n, min_periods=1).mean())
                       .round(3))
    return df


def calc_mean_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加滚动均值家族：MA(5/10/20/40/60)、三日/五日换手率、TA3/TA5。"""
    missing = {'code', 'close', 'turnover_ratio'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_mean_indicators 缺少源列: {missing}')

    for n in [5, 10, 20, 40, 60]:
        col = f'MA{n}'
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['close']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(4))

    for n, col in [(3, '三日换手率'), (5, '五日换手率')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['turnover_ratio']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(3))

    return calc_ta3_ta5(df, overwrite)


def calc_turnover_daily(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率日比较：TR_di / TR_di-1"""
    if 'turnover_ratio' not in df.columns:
        raise KeyError('缺少换手率列')
    if overwrite or 'turnover_daily' not in df.columns:
        df['turnover_daily'] = (df.groupby('code')['turnover_ratio']
                                .transform(lambda x: x / x.shift(1)).round(4))
    return df


def calc_turnover_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率均值比较：TR_di / TR_TA5"""
    if overwrite or 'turnover_ma5_ratio' not in df.columns:
        df['turnover_ma5_ratio'] = (df['turnover_ratio'] / df['turnover_ma5']).round(4)
    return df
