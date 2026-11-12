# -*- coding: utf-8 -*-
"""_kline_lib.py —— K 线形态纯函数库

包含 7 个 K 线形态指标 + 四价涨跌幅。
纯数学计算，不做数据补齐、不做写库。
"""
import pandas as pd
import numpy as np


def calc_kline_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 7 个 K 线形态指标（全 round(2)）：
    gap、upper_shadow、upper_shadow_ratio、lower_shadow、lower_shadow_ratio、
    body_change、body_change_ratio。
    一字板（最高=最低）：三个 *_ratio 置 0。"""
    missing = {'code', 'open', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_kline_indicators 缺少源列: {missing}')

    prev_close = df.groupby('code', sort=False)['close'].shift(1)

    rng = df['high'] - df['low']
    board = rng == 0
    safe_rng = rng.mask(board)

    upper = df['high'] - np.maximum(df['open'], df['close'])
    lower = np.minimum(df['open'], df['close']) - df['low']
    body = df['close'] - df['open']

    calcs = {
        'gap':                (df['open'] / prev_close - 1) * 100,
        'upper_shadow':       upper / prev_close * 100,
        'upper_shadow_ratio': upper / safe_rng * 100,
        'lower_shadow':       lower / prev_close * 100,
        'lower_shadow_ratio': lower / safe_rng * 100,
        'body_change':        body / prev_close * 100,
        'body_change_ratio':  body.abs() / safe_rng * 100,
    }
    ratio_cols = {'upper_shadow_ratio', 'lower_shadow_ratio', 'body_change_ratio'}

    for col, s in calcs.items():
        if overwrite or col not in df.columns:
            v = s.round(2)
            if col in ratio_cols:
                v = v.mask(board, 0.0)
            df[col] = v
    return df


def calc_ohlc_pct(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """计算最高、最低相对于前一日收盘的涨跌幅(%)"""
    if not overwrite and 'high_pct' in df.columns:
        return df

    prev_close = df.groupby('code', sort=False)['close'].shift(1)
    safe_prev = prev_close.replace(0, pd.NA)

    df['high_pct'] = ((df['high'] / safe_prev - 1) * 100).round(2)
    df['low_pct']  = ((df['low'] / safe_prev - 1) * 100).round(2)

    return df
