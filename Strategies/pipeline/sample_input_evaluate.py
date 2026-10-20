# -*- coding: utf-8 -*-
"""
基础形态评估 (T01 核心逻辑)
职责：接收主流程的上下文，只算纯客观数值，不碰参数阈值。
"""
import pandas as pd

def evaluate_basic(df: pd.DataFrame, d0x_idx: int, share_cap: float) -> dict:
    """
    计算基础指标：流通股本、阶段低价、流通市值。
    :param df: 股票日线数据
    :param d0x_idx: 主流程找到的 D0x 索引
    :param share_cap: 从数据库查到的真实流通股本
    :return: 纯数值字典
    """
    results = {}
    
    # 1. 流通股本 (由外部传入)
    results["share_cap_value"] = round(share_cap, 2)
    
    # 2. 阶段低价 (D0x 的最低价)
    if d0x_idx is not None and d0x_idx < len(df):
        stage_low = float(df.loc[d0x_idx, '最低'])
        d0x_close = float(df.loc[d0x_idx, '收盘'])
    else:
        stage_low = 0.0
        d0x_close = 0.0
        
    results["stage_low_value"] = round(stage_low, 2)
    
    # 3. 流通市值 (股本 * D0x 收盘价)
    results["mkt_cap_value"] = round(share_cap * d0x_close, 2)
    
    return results
