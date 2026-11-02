# -*- coding: utf-8 -*-
"""
infra/support/indicators.py —— 底层基础指标算子库
职责：纯数学计算（公式 + round + 组内 shift + 一字板置0）。
不做：数据补齐（调用方）、格式转换/写库（convert 文件）、异常兜底。
前提：df 已按 (代码,日期) 排序、源列齐备；缺源列直接 KeyError。
"""

import pandas as pd
import numpy as np


# ============ 当日家族：TR / TP / daily_return / amplitude ============

def calc_daily_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 4 列：换手率TR、TP、daily_return、amplitude。
    daily_return/amplitude 依赖昨收（组内 shift(1)），
    批首行昨收缺口由调用方（patch）算前回填。"""
    missing = {'代码', '成交量', '总股本', '最高', '最低', '收盘'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_daily_indicators 缺少源列: {missing}')

    # 换手率 TR
    if overwrite or '换手率TR' not in df.columns:
        df['换手率TR'] = (df['成交量'] / df['总股本'].replace(0, np.nan)).round(3)

    # TP 典型价格（不依赖昨收，round 4）
    if overwrite or 'TP' not in df.columns:
        df['TP'] = ((df['最高'] + df['最低'] + df['收盘']) / 3).round(4)

    # 昨收 = 组内 shift(1)
    prev_close = df.groupby('代码', sort=False)['收盘'].shift(1)

    if overwrite or 'daily_return' not in df.columns:
        df['daily_return'] = ((df['收盘'] / prev_close - 1) * 100).round(2)

    if overwrite or 'amplitude' not in df.columns:
        df['amplitude'] = ((df['最高'] - df['最低']) / prev_close * 100).round(2)

    return df


# ============ 均值家族：MA / VA / TA（滚动均值） ============

def calc_ta3_ta5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 TA3/TA5 —— 换手率TR 的 3/5 日滚动均值，round(3)。"""
    missing = {'代码', '换手率TR'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_ta3_ta5 缺少源列: {missing}')
    for n, col in [(3, 'TA3'), (5, 'TA5')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('代码')['换手率TR']
                       .transform(lambda x, n=n: x.rolling(n, min_periods=1).mean())
                       .round(3))
    return df


def calc_mean_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加滚动均值家族：MA(5/10/20/40/60)、VA(3/5/10/20)、三日/五日换手率、TA3/TA5。
    依赖 换手率TR 列——须先跑 calc_daily_indicators。"""
    missing = {'代码', '收盘', '成交量', '换手率TR'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_mean_indicators 缺少源列: {missing}')

    for n in [5, 10, 20, 40, 60]:
        col = f'MA{n}'
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('代码')['收盘']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(4))

    for n in [3, 5, 10, 20]:
        col = f'VA{n}'
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('代码')['成交量']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean())
                       .round(0).fillna(0).astype(int))

    for n, col in [(3, '三日换手率'), (5, '五日换手率')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('代码')['换手率TR']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(3))

    return calc_ta3_ta5(df, overwrite)


# ============ K线形态家族：7 列 ============

def calc_kline_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 7 个 K 线形态指标（全 round(2)）：
    gap、upper_shadow、upper_shadow_ratio、lower_shadow、lower_shadow_ratio、
    body_change、body_change_ratio。
    依赖昨收（组内 shift(1)）；批首行昨收缺口由调用方（patch）算前回填。
    一字板（最高=最低）：三个 *_ratio 置 0（客观事实）。"""
    missing = {'代码', '开盘', '最高', '最低', '收盘'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_kline_indicators 缺少源列: {missing}')

    prev_close = df.groupby('代码', sort=False)['收盘'].shift(1)

    rng = df['最高'] - df['最低']
    board = rng == 0                      # 一字板
    safe_rng = rng.mask(board)            # 仅防除0

    upper = df['最高'] - np.maximum(df['开盘'], df['收盘'])
    lower = np.minimum(df['开盘'], df['收盘']) - df['最低']
    body = df['收盘'] - df['开盘']

    calcs = {
        'gap':                (df['开盘'] / prev_close - 1) * 100,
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
