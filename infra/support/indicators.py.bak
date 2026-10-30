# -*- coding: utf-8 -*-
"""
infra/support/indicators.py —— 底层基础指标计算库
职责：提供纯数学的 Pandas 计算（MA、VA、换手率、CP、TP等），无状态、不连库。
"""
import pandas as pd
import numpy as np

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
        

        
    return df


def calc_cum_gain(df: pd.DataFrame, start_idx, end_idx):
    """计算 start_idx → end_idx 的累积涨跌幅(%)，保留2位。"""
    if start_idx is None or end_idx is None or end_idx == start_idx:
        return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    return round((end_close / start_close - 1) * 100, 2)
