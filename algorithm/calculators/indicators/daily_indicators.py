# -*- coding: utf-8 -*-
"""daily_indicators.py —— 日指标（sync 专用）

纯数学计算：公式 + round + 组内 shift。
不做：数据补齐、格式转换/写库、异常兜底。
前提：df 已按 (代码,日期) 排序、源列齐备；缺源列直接 KeyError。

契约：一个函数一份，绑在函数身上（def X 后紧跟 X.__contract__）。
kline 组（_kline_indicators / _ohlc_pct）暂留老文件，下一步单独成文并修分母。
"""
import numpy as np
import pandas as pd


# ==================== 基础指标 ====================
def _turnover_ratio(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """换手率 TR = volume / float_share。"""
    missing = {'volume', 'float_share'} - set(df.columns)
    if missing:
        raise KeyError(f'_turnover_ratio 缺少源列: {missing}')
    if overwrite or 'turnover_ratio' not in df.columns:
        df['turnover_ratio'] = (df['volume'] / df['float_share'].replace(0, np.nan)).round(3)
    return df


_turnover_ratio.__contract__ = {
    "display_name": "换手率",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["turnover_ratio"],
    "depend_on": [],
    "rules": [],
}


def _typical_price(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """典型价格 TP = (high + low + close) / 3。"""
    missing = {'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_typical_price 缺少源列: {missing}')
    if overwrite or 'typical_price' not in df.columns:
        df['typical_price'] = ((df['high'] + df['low'] + df['close']) / 3).round(4)
    return df


_typical_price.__contract__ = {
    "display_name": "典型价格",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["typical_price"],
    "depend_on": [],
    "rules": [],
}


def _daily_return(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """日涨跌幅 = close / prev_close - 1，百分数。"""
    missing = {'code', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_daily_return 缺少源列: {missing}')
    if overwrite or 'daily_return' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['daily_return'] = ((df['close'] / prev_close - 1) * 100).round(2)
    return df


_daily_return.__contract__ = {
    "display_name": "日涨跌幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["daily_return"],
    "depend_on": [],
    "rules": [],
}


def _amplitude(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """振幅 = (high - low) / prev_close，百分数。"""
    missing = {'code', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'_amplitude 缺少源列: {missing}')
    if overwrite or 'amplitude' not in df.columns:
        prev_close = df.groupby('code', sort=False)['close'].shift(1)
        df['amplitude'] = ((df['high'] - df['low']) / prev_close * 100).round(2)
    return df


_amplitude.__contract__ = {
    "display_name": "振幅",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["amplitude"],
    "depend_on": [],
    "rules": [],
}


# ==================== 价格均线 ====================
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


_ma.__contract__ = {
    "display_name": "价格均线（参数载体）",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"n": "窗口长度", "overwrite": "是否覆盖已有列"},
    "emit": ["ma"],
    "depend_on": [],
    "rules": ["列名随 n 变化：ma{n}"],
}


def _ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """5 日均线。"""
    return _ma(df, 5, overwrite)


_ma5.__contract__ = {
    "display_name": "5日均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["ma5"],
    "depend_on": ["_ma"],
    "rules": [],
}


def _ma10(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """10 日均线。"""
    return _ma(df, 10, overwrite)


_ma10.__contract__ = {
    "display_name": "10日均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["ma10"],
    "depend_on": ["_ma"],
    "rules": [],
}


def _ma20(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """20 日均线。"""
    return _ma(df, 20, overwrite)


_ma20.__contract__ = {
    "display_name": "20日均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["ma20"],
    "depend_on": ["_ma"],
    "rules": [],
}


def _ma40(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """40 日均线。"""
    return _ma(df, 40, overwrite)


_ma40.__contract__ = {
    "display_name": "40日均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["ma40"],
    "depend_on": ["_ma"],
    "rules": [],
}


def _ma60(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """60 日均线。"""
    return _ma(df, 60, overwrite)


_ma60.__contract__ = {
    "display_name": "60日均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["ma60"],
    "depend_on": ["_ma"],
    "rules": [],
}


# ==================== 换手率均线 ====================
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


_turnover_ma.__contract__ = {
    "display_name": "换手率均线（参数载体）",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"n": "窗口长度", "overwrite": "是否覆盖已有列"},
    "emit": ["turnover_ma"],
    "depend_on": ["_turnover_ratio"],
    "rules": ["列名随 n 变化：turnover_ma{n}"],
}


def _turnover_ma3(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """3 日换手率均线。"""
    return _turnover_ma(df, 3, overwrite)


_turnover_ma3.__contract__ = {
    "display_name": "3日换手率均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["turnover_ma3"],
    "depend_on": ["_turnover_ma"],
    "rules": [],
}


def _turnover_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """5 日换手率均线。"""
    return _turnover_ma(df, 5, overwrite)


_turnover_ma5.__contract__ = {
    "display_name": "5日换手率均线",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["turnover_ma5"],
    "depend_on": ["_turnover_ma"],
    "rules": [],
}


def _turnover_vs_dod(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率日比较：TR_di / TR_di-1"""
    if 'turnover_ratio' not in df.columns:
        raise KeyError('缺少换手率列')
    if overwrite or 'turnover_vs_dod' not in df.columns:
        df['turnover_vs_dod'] = (df.groupby('code')['turnover_ratio']
                                .transform(lambda x: x / x.shift(1)).round(4))
    return df


_turnover_vs_dod.__contract__ = {
    "display_name": "换手率环比",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["turnover_vs_dod"],
    "depend_on": ["_turnover_ratio"],
    "rules": [],
}


def _turnover_vs_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率均值比较：TR_di / TR_TA5"""
    if overwrite or 'turnover_vs_ma5' not in df.columns:
        df['turnover_vs_ma5'] = (df['turnover_ratio'] / df['turnover_ma5']).round(4)
    return df


_turnover_vs_ma5.__contract__ = {
    "display_name": "换手率对5日均量",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["turnover_vs_ma5"],
    "depend_on": ["_turnover_ratio", "_turnover_ma5"],
    "rules": [],
}
