# -*- coding: utf-8 -*-
"""
infra/support/indicators.py —— 底层基础指标计算库
职责：提供纯数学的 Pandas 计算（MA、VA、换手率、CP、TP等），无状态、不连库。
"""
import pandas as pd
import numpy as np

def calc_ta3_ta5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """
    追加 TA3/TA5 —— 换手率TR 的滚动均值（与 MA 家族同款，不依赖 VA3/VA5）。
    沿用本库 rolling(min_periods=1) 约定：头部窗口不足按部分窗均值，不留 NULL。

    :param df: 需含 [代码, 换手率TR]；列已存在且 overwrite=False 时跳过（sync 增量语义）
    :param overwrite: True=强制重算（patch 回补场景）
    """
    missing = {'代码', '换手率TR'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_ta3_ta5 缺少源列: {missing}')
    for n, col in [(3, 'TA3'), (5, 'TA5')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('代码')['换手率TR']
                         .transform(lambda x, n=n: x.rolling(n, min_periods=1).mean())
                         .round(3))
    return df

def calc_daily_indicators(df: pd.DataFrame) -> pd.DataFrame:
    """
    接收包含[代码, 最高, 最低, 收盘, 成交量, 盘后成交量, 成交额, 总股本]的 DataFrame，
    返回追加了所有基础指标的 DataFrame。
    """
    # 1. 基础换手率 TR (保留3位)
    if '换手率TR' not in df.columns:
        df['换手率TR'] = (df['成交量'] / df['总股本'].replace(0, np.nan)).round(3).fillna(0)
    
    # 2. MA 系列 (5,10,20,40,60) 保留4位
    for n in [5, 10, 20, 40, 60]:
        col_name = f'MA{n}'
        if col_name not in df.columns:
            df[col_name] = df.groupby('代码')['收盘'].transform(lambda x: x.rolling(n, min_periods=1).mean()).round(4)
            
    # 3. VA 系列 (3,5,10,20) 取整
    for n in [3, 5, 10, 20]:
        col_name = f'VA{n}'
        if col_name not in df.columns:
            df[col_name] = df.groupby('代码')['成交量'].transform(lambda x: x.rolling(n, min_periods=1).mean()).fillna(0).astype(int)
            
    # 4. 换手率衍生指标 (对齐数据库字段名)
    if '三日换手率' not in df.columns:
        df['三日换手率'] = df.groupby('代码')['换手率TR'].transform(lambda x: x.rolling(3, min_periods=1).mean()).round(3)
    if '五日换手率' not in df.columns:
        df['五日换手率'] = df.groupby('代码')['换手率TR'].transform(lambda x: x.rolling(5, min_periods=1).mean()).round(3)
        
    # 5. TA3/TA5（User_daily 宽表列；换手率滚动均值）
    df = calc_ta3_ta5(df)
    
# ==== 日线 K 线指标算子（追加 10 列，对齐 User_daily 字段名）====
def calc_kline_indicators(df: pd.DataFrame,
                          df_daily: pd.DataFrame = None,
                          overwrite: bool = False) -> pd.DataFrame:
    """
    追加 10 个 K 线指标（全 round(2)）：
        daily_return        涨跌幅          (今收/昨收-1)*100                  可负
        amplitude           振幅            (最高-最低)/昨收*100               ≥0
        gap                 跳空幅度        (开盘/昨收-1)*100                  可负
        upper_shadow        上影线幅度      (最高-max(开,收))/昨收*100         ≥0
        upper_shadow_ratio  上影线占比      (最高-max(开,收))/(最高-最低)*100  ≥0
        lower_shadow        下影线幅度      (min(开,收)-最低)/昨收*100         ≥0
        lower_shadow_ratio  下影线占比      (min(开,收)-最低)/(最高-最低)*100  ≥0
        body_change         实体涨跌幅      (收-开)/昨收*100                   可负
        body_change_ratio   实体涨跌幅占比  |收-开|/(最高-最低)*100            ≥0
        TP 典型价格 typical_price（round(4)     (最高+最低+收盘)/3                ≥0，不依赖昨收
    昨收 = 组内 shift(1)，df 须按 (代码,日期) 排序（与 MA/VA 同前提）。
    批首行昨收从 df_daily 取上一交易日收盘（切片须含各代码批首前的最后一根日线，
    全量回填=2023 末交易日）；仅 2024-01-02 后上市首日等无前日数据 → 8 列 NaN。
    最高=最低（一字板）→ 三个 *_ratio 置 0（振幅=0 已体现形态，避免 NULL 下游字符串化）；占比列纯当日结构，永不 NULL。
    列已存在且 overwrite=False 时跳过（sync 增量语义）。中文显示名见 docstring。
    """
    src = ['代码', '日期', '开盘', '最高', '最低', '收盘']

    # 0. 缺源列 → 从日线表按 (代码,日期) 补齐
    if df_daily is not None:
        miss = [c for c in src if c not in df.columns]
        if miss:
            df = df.merge(df_daily[['代码', '日期'] + miss],
                          on=['代码', '日期'], how='left')
    missing = set(src) - set(df.columns)
    if missing:
        raise KeyError(f'calc_kline_indicators 缺少源列: {missing}')

    # 1. 昨收 = 组内 shift(1)；批首行从日线表取上一交易日收盘
    prev_close = df.groupby('代码', sort=False)['收盘'].shift(1)
    if df_daily is not None:
        first = prev_close.isna()
        if first.any():
            hist = df_daily[src].sort_values(['代码', '日期']).copy()
            hist['日线昨收'] = hist.groupby('代码')['收盘'].shift(1)
            ext = (df.loc[first, ['代码', '日期']]
                     .merge(hist[['代码', '日期', '日线昨收']],
                            on=['代码', '日期'], how='left')['日线昨收'])
            ext.index = df.index[first]
            prev_close.loc[first] = ext
    prev_close = prev_close.replace(0, np.nan)

        # 2. 中间量：区间/上影/下影/实体
    rng   = (df['最高'] - df['最低'])
    board = rng == 0                        # 一字板：振幅=0 已优先体现该形态
    safe_rng = rng.mask(board)              # 仅作除法防 0
    upper = df['最高'] - np.maximum(df['开盘'], df['收盘'])
    lower = np.minimum(df['开盘'], df['收盘']) - df['最低']
    body  = df['收盘'] - df['开盘']

    # 3. 十列计算
    calcs = {
        'daily_return':       (df['收盘'] / prev_close - 1) * 100,
        'amplitude':          (df['最高'] - df['最低']) / prev_close * 100,
        'gap':                (df['开盘'] / prev_close - 1) * 100,
        'upper_shadow':       upper / prev_close * 100,
        'upper_shadow_ratio': upper / safe_rng * 100,
        'lower_shadow':       lower / prev_close * 100,
        'lower_shadow_ratio': lower / safe_rng * 100,
        'body_change':        body / prev_close * 100,
        'body_change_ratio':  body.abs() / safe_rng * 100,
        'TP': (df['最高'] + df['最低'] + df['收盘']) / 3,   # 典型价格 typical_price → 库内既有 TP 列

    }
    ratio_cols = {'upper_shadow_ratio', 'lower_shadow_ratio', 'body_change_ratio'}
    for col, s in calcs.items():
        if overwrite or col not in df.columns:
            v = s.round(4 if col == 'TP' else 2)
            if col in ratio_cols:
                v = v.mask(board, 0.0)      # 一字板占比 → 0，不留 NULL
            df[col] = v
    return df
