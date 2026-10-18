# -*- coding: utf-8 -*-
"""evaluate · 核心计算引擎（纯函数）"""

import pandas as pd
import numpy as np

def calc_macro_label(df: pd.DataFrame, p: dict) -> pd.Series:
    """
    计算阶段空间标签 (Macro)。
    输入: df 需包含 'close' 列
    逻辑: 未来 macro_window 天的累积收益
          > up_th 记为 1 (上涨)
          < dn_th 记为 -1 (下跌)
          其余为 0 (震荡)
    """
    window = p['macro_window']
    up_th = p['macro_up_th']
    dn_th = p['macro_dn_th']
    
    # 计算未来 window 天的累积收益
    future_return = df['close'].shift(-window) / df['close'] - 1
    
    # 打标签
    labels = pd.Series(0, index=df.index) # 默认震荡
    labels[future_return > up_th] = 1     # 上涨
    labels[future_return < dn_th] = -1    # 下跌
    
    # 未来数据缺失的地方记为 NaN
    labels[future_return.isna()] = np.nan
    return labels

def calc_micro_label(df: pd.DataFrame, p: dict) -> pd.Series:
    """
    计算买卖时机标签 (Micro)。
    输入: df 需包含 'close' 列
    逻辑: 未来 micro_window 天的累积收益
          > up_th 记为 1 (上涨)
          < dn_th 记为 -1 (下跌)
          其余为 0 (震荡)
    """
    window = p['micro_window']
    up_th = p['micro_up_th']
    dn_th = p['micro_dn_th']
    
    # 计算未来 window 天的累积收益
    future_return = df['close'].shift(-window) / df['close'] - 1
    
    # 打标签
    labels = pd.Series(0, index=df.index)
    labels[future_return > up_th] = 1
    labels[future_return < dn_th] = -1
    
    labels[future_return.isna()] = np.nan
    return labels

def calc_max_drawdown(nav_series: pd.Series) -> float:
    """
    计算最大回撤 (Max Drawdown)。
    输入: 资金净值序列 (如 [1.0, 1.1, 0.9, 1.2])
    """
    if len(nav_series) == 0:
        return 0.0
    cummax = nav_series.cummax()
    drawdown = nav_series / cummax - 1
    return float(drawdown.min())
