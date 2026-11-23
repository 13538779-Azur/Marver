# -*- coding: utf-8 -*-
"""kline.py —— K 线形态指标

一个函数产一列，全部 round(2)。分母口径：振幅（amplitude，%），由 _amplitude 产出，
不在这里重算；一字板（high == low，amplitude == 0）时 *_ratio 置 0。
"""
import numpy as np
import pandas as pd


def _gap(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """跳空：开盘相对前收的涨跌幅(%)。"""
    missing = {'code', 'open', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_gap 缺少源列: {missing}')
    if overwrite or 'gap' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['gap'] = ((df['open'] / prev_close - 1) * 100).round(2)
    return df


_gap.__contract__ = {
    "display_name": "跳空",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["gap"],
    "depend_on": [],
    "rules": ["百分数口径"],
}


def _upper_shadow(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """上影线：high - max(open, close)，相对前收(%)。"""
    missing = {'code', 'high', 'open', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_upper_shadow 缺少源列: {missing}')
    if overwrite or 'upper_shadow' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        upper = df['high'] - np.maximum(df['open'], df['close'])
        df['upper_shadow'] = (upper / prev_close * 100).round(2)
    return df


_upper_shadow.__contract__ = {
    "display_name": "上影线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["upper_shadow"],
    "depend_on": [],
    "rules": ["百分数口径"],
}


def _upper_shadow_ratio(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """上影线占振幅比(%)：upper_shadow / amplitude * 100。"""
    missing = {'upper_shadow', 'amplitude'} - set(df.columns)
    if missing:
        raise KeyError(f'_upper_shadow_ratio 缺少依赖列: {missing}')
    if overwrite or 'upper_shadow_ratio' not in df.columns:
        safe = df['amplitude'].replace(0, np.nan)
        v = (df['upper_shadow'] / safe * 100).round(2)
        df['upper_shadow_ratio'] = v.mask(df['amplitude'] == 0, 0.0)
    return df


_upper_shadow_ratio.__contract__ = {
    "display_name": "上影线占振幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["upper_shadow_ratio"],
    "depend_on": ["_upper_shadow", "_amplitude"],
    "rules": ["分母是振幅(%)", "一字板置 0"],
}


def _lower_shadow(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """下影线：min(open, close) - low，相对前收(%)。"""
    missing = {'code', 'low', 'open', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_lower_shadow 缺少源列: {missing}')
    if overwrite or 'lower_shadow' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        lower = np.minimum(df['open'], df['close']) - df['low']
        df['lower_shadow'] = (lower / prev_close * 100).round(2)
    return df


_lower_shadow.__contract__ = {
    "display_name": "下影线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["lower_shadow"],
    "depend_on": [],
    "rules": ["百分数口径"],
}


def _lower_shadow_ratio(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """下影线占振幅比(%)：lower_shadow / amplitude * 100。"""
    missing = {'lower_shadow', 'amplitude'} - set(df.columns)
    if missing:
        raise KeyError(f'_lower_shadow_ratio 缺少依赖列: {missing}')
    if overwrite or 'lower_shadow_ratio' not in df.columns:
        safe = df['amplitude'].replace(0, np.nan)
        v = (df['lower_shadow'] / safe * 100).round(2)
        df['lower_shadow_ratio'] = v.mask(df['amplitude'] == 0, 0.0)
    return df


_lower_shadow_ratio.__contract__ = {
    "display_name": "下影线占振幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["lower_shadow_ratio"],
    "depend_on": ["_lower_shadow", "_amplitude"],
    "rules": ["分母是振幅(%)", "一字板置 0"],
}


def _body_change(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """实体涨跌：close - open，相对前收(%)。"""
    missing = {'code', 'open', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_body_change 缺少源列: {missing}')
    if overwrite or 'body_change' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        body = df['close'] - df['open']
        df['body_change'] = (body / prev_close * 100).round(2)
    return df


_body_change.__contract__ = {
    "display_name": "实体涨跌",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["body_change"],
    "depend_on": [],
    "rules": ["百分数口径"],
}


def _body_change_ratio(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """实体占振幅比(%)：abs(body_change) / amplitude * 100。"""
    missing = {'body_change', 'amplitude'} - set(df.columns)
    if missing:
        raise KeyError(f'_body_change_ratio 缺少依赖列: {missing}')
    if overwrite or 'body_change_ratio' not in df.columns:
        safe = df['amplitude'].replace(0, np.nan)
        v = (df['body_change'].abs() / safe * 100).round(2)
        df['body_change_ratio'] = v.mask(df['amplitude'] == 0, 0.0)
    return df


_body_change_ratio.__contract__ = {
    "display_name": "实体占振幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["body_change_ratio"],
    "depend_on": ["_body_change", "_amplitude"],
    "rules": ["分母是振幅(%)", "一字板置 0"],
}


def _high_pct(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """最高相对前收的涨跌幅(%)。"""
    missing = {'code', 'high', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_high_pct 缺少源列: {missing}')
    if overwrite or 'high_pct' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['high_pct'] = ((df['high'] / prev_close.replace(0, pd.NA) - 1) * 100).round(2)
    return df


_high_pct.__contract__ = {
    "display_name": "最高涨幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["high_pct"],
    "depend_on": [],
    "rules": ["百分数口径"],
}


def _low_pct(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """最低相对前收的涨跌幅(%)。"""
    missing = {'code', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_low_pct 缺少源列: {missing}')
    if overwrite or 'low_pct' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['low_pct'] = ((df['low'] / prev_close.replace(0, pd.NA) - 1) * 100).round(2)
    return df


_low_pct.__contract__ = {
    "display_name": "最低跌幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["low_pct"],
    "depend_on": [],
    "rules": ["百分数口径"],
}
