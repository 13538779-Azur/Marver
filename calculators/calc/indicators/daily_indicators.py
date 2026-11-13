# -*- coding: utf-8 -*-
"""daily_indicators.py —— 日指标（sync 专用）

纯数学计算：公式 + round + 组内 shift + 一字板置0。
不做：数据补齐、格式转换/写库、异常兜底。
前提：df 已按 (代码,日期) 排序、源列齐备；缺源列直接 KeyError。
"""
import pandas as pd
import numpy as np
from infra.contracts.registry import register_function

# ==================== 基础指标组 ====================

@register_function(name="_turnover_ratio")
def _turnover_ratio(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """换手率 TR = volume / float_share。"""
    missing = {'volume', 'float_share'} - set(df.columns)
    if missing:
        raise KeyError(f'_turnover_ratio 缺少源列: {missing}')
    if overwrite or 'turnover_ratio' not in df.columns:
        df['turnover_ratio'] = (df['volume'] / df['float_share'].replace(0, np.nan)).round(3)
    return df


@register_function(name="_typical_price")
def _typical_price(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """典型价格 TP = (high + low + close) / 3。"""
    missing = {'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_typical_price 缺少源列: {missing}')
    if overwrite or 'typical_price' not in df.columns:
        df['typical_price'] = ((df['high'] + df['low'] + df['close']) / 3).round(4)
    return df


@register_function(name="_daily_return")
def _daily_return(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """日涨跌幅 = close / prev_close - 1，百分数。"""
    missing = {'code', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_daily_return 缺少源列: {missing}')
    if overwrite or 'daily_return' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['daily_return'] = ((df['close'] / prev_close - 1) * 100).round(2)
    return df


@register_function(name="_amplitude")
def _amplitude(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """振幅 = (high - low) / prev_close，百分数。"""
    missing = {'code', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_amplitude 缺少源列: {missing}')
    if overwrite or 'amplitude' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['amplitude'] = ((df['high'] - df['low']) / prev_close * 100).round(2)
    return df

# ==================== 均线组 ====================

def _ma(df: pd.DataFrame, n: int, overwrite: bool = False) -> pd.DataFrame:
    """通用价格均线：MA(n) = close 的 n 日滚动均值。"""
    missing = {'code', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_ma 缺少源列: {missing}')
    col = f'ma{n}'
    if overwrite or col not in df.columns:
        df[col] = (df.groupby('code')['close']
                   .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(4))
    return df


@register_function(name="_ma5")
def _ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """5 日均线。"""
    return _ma(df, 5, overwrite)


@register_function(name="_ma10")
def _ma10(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """10 日均线。"""
    return _ma(df, 10, overwrite)


@register_function(name="_ma20")
def _ma20(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """20 日均线。"""
    return _ma(df, 20, overwrite)


@register_function(name="_ma40")
def _ma40(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """40 日均线。"""
    return _ma(df, 40, overwrite)


@register_function(name="_ma60")
def _ma60(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """60 日均线。"""
    return _ma(df, 60, overwrite)

# ==================== 换手率均线组 ====================

def _turnover_ma(df: pd.DataFrame, n: int, overwrite: bool = False) -> pd.DataFrame:
    """通用换手率均线：turnover_ma(n)。"""
    missing = {'code', 'turnover_ratio'} - set(df.columns)
    if missing:
        raise KeyError(f'_turnover_ma 缺少源列: {missing}')
    col = f'turnover_ma{n}'
    if overwrite or col not in df.columns:
        df[col] = (df.groupby('code')['turnover_ratio']
                   .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(3))
    return df


@register_function(name="_turnover_ma3")
def _turnover_ma3(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """3 日换手率均线。"""
    return _turnover_ma(df, 3, overwrite)


@register_function(name="_turnover_ma5")
def _turnover_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """5 日换手率均线。"""
    return _turnover_ma(df, 5, overwrite)


@register_function(name="_turnover_vs_dod")
def _turnover_vs_dod(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率日比较：TR_di / TR_di-1"""
    if 'turnover_ratio' not in df.columns:
        raise KeyError('缺少换手率列')
    if overwrite or 'turnover_vs_dod' not in df.columns:
        df['turnover_vs_dod'] = (df.groupby('code')['turnover_ratio']
                                .transform(lambda x: x / x.shift(1)).round(4))
    return df


@register_function(name="_turnover_vs_ma5")
def _turnover_vs_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率均值比较：TR_di / TR_TA5"""
    if overwrite or 'turnover_vs_ma5' not in df.columns:
        df['turnover_vs_ma5'] = (df['turnover_ratio'] / df['turnover_ma5']).round(4)
    return df

# ==================== K线组 ====================

@register_function(name="_kline_indicators")
def _kline_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 7 个 K 线形态指标（全 round(2)）：
    gap、upper_shadow、upper_shadow_ratio、lower_shadow、lower_shadow_ratio、
    body_change、body_change_ratio。
    一字板（最高=最低）：三个 *_ratio 置 0。"""
    missing = {'code', 'open', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_kline_indicators 缺少源列: {missing}')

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


@register_function(name="_ohlc_pct")
def _ohlc_pct(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """计算最高、最低相对于前一日收盘的涨跌幅(%)"""
    if not overwrite and 'high_pct' in df.columns:
        return df

    prev_close = df.groupby('code', sort=False)['close'].shift(1)
    safe_prev = prev_close.replace(0, pd.NA)

    df['high_pct'] = ((df['high'] / safe_prev - 1) * 100).round(2)
    df['low_pct']  = ((df['low'] / safe_prev - 1) * 100).round(2)

    return df