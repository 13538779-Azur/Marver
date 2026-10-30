# -*- coding: utf-8 -*-
"""
infrastructure/core/column_mapping.py —— 数据库列名映射字典
职责：将 MySQL 源表的中文列名，统一映射为标准的英文字段名（用于 Qlib 和 Pandas）。
规则：任何新加的源表字段，必须在此处登记，否则一律不认。
"""

# 数据库中文名 -> 标准英文字段名
DB_TO_EN = {
    # 基础事实与行情
    "代码": "code",
    "日期": "date",
    "开盘": "open",
    "最高": "high",
    "最低": "low",
    "收盘": "close",
    "昨收": "prev_close",
    "成交量": "volume",
    "成交额": "amount",
    
    # 均线与量能
    "换手率TR": "turnover_ratio",
    "MA5": "price_ma5",
    "MA10": "price_ma10",
    "MA20": "price_ma20",
    "MA40": "price_ma40",
    "MA60": "price_ma60",
    "TA3": "turnover_ma3",
    "TA5": "turnover_ma5",
    "CP": "vwap",
    "TP": "typical_price",
    "盘后异动": "post_market_anomaly",
    "CP": "vwap",
    "TP": "typical_price",
    "盘后异动": "post_market_anomaly",
    
    # 日线天数
    "最低价60日": "price_min_60",
    "最高价60日": "price_max_60",
    "间隔60最低天数": "days_since_min_60",
    "间隔60最高天数": "days_since_max_60",
    
    # 概要信息
    "总股本": "total_share",
    "流通股本": "float_share",
    "总市值": "market_cap",
    "名称": "name"
}

def translate_df_columns(df):
    """
    将 DataFrame 中的数据库中文列名翻译为英文字段名。
    如果 DataFrame 为空，或没有需要翻译的列，则原样返回。
    """
    if df is None or df.empty:
        return df
    return df.rename(columns=DB_TO_EN)
