# -*- coding: utf-8 -*-
"""
db_columns.py —— 数据库中文列名映射

role: 中文列名到标准英文字段名的唯一映射（Qlib / Pandas 同用）
not_do: 不读库、不改值；translate_df_columns 只替换列名，取数在 core/db
surface: DB_TO_EN；translate_df_columns(df)
debt: 新源表字段必须在此登记；未登记的一律不认（无兜底）
"""

# 数据库中文名 -> 标准英文字段名
DB_TO_EN = {
    # 基础事实与行情
    "代码": "code",
    "日期": "date",
    "日线ID": "day_id",
    "开盘": "open",
    "最高": "high",
    "最低": "low",
    "收盘": "close",
    "昨收": "prev_close",
    "成交量": "volume",
    "盘后成交量": "post_volume",
    "成交额": "amount",
    
    # 均线与量能
    "换手率TR": "turnover_ratio",
    "MA5": "ma5",
    "MA10": "ma10",
    "MA20": "ma20",
    "MA40": "ma40",
    "MA60": "ma60",
    "TA3": "turnover_ma3",
    "TA5": "turnover_ma5",
    "CP": "vwap",
    "TP": "typical_price",
    "盘后异动": "post_market_anomaly",
    
    # 衍生客观指标
    "daily_return": "daily_return",
    "amplitude": "amplitude",
    "gap": "gap",
    "upper_shadow": "upper_shadow",
    "upper_shadow_ratio": "upper_shadow_ratio",
    "lower_shadow": "lower_shadow",
    "lower_shadow_ratio": "lower_shadow_ratio",
    "body_change": "body_change",
    "body_change_ratio": "body_change_ratio",
    "close_pct": "close_pct",
    "open_pct": "open_pct",
    "high_pct": "high_pct",
    "low_pct": "low_pct",
    
    # 日线天数 (部分可能存在其他表)
    "最低价60日": "price_min_60",
    "最高价60日": "price_max_60",
    "间隔60最低天数": "days_since_min_60",
    "间隔60最高天数": "days_since_max_60",
    
    # 概要信息
    "总股本": "total_share",
    "流通股本": "float_share",
    "总市值": "market_cap",
    "名称": "name",
    
    # 概要表 - 已改名字段映射补充
    "上市日期": "ipo_date",
    "最近收盘": "last_close",
    "修复日期": "fix_date",
    "最早缺少日线日期": "earliest_missing_date",
    "市盈率": "pe_ratio",
    "更新日线天数": "update_days_daily",
    "更新交易明细": "update_time_detail",
    "所属板块": "industry_sector"
}

def translate_df_columns(df):
    """
    将 DataFrame 中的数据库中文列名翻译为英文字段名。
    如果 DataFrame 为空，或没有需要翻译的列，则原样返回。
    """
    if df is None or df.empty:
        return df
    return df.rename(columns=DB_TO_EN)
