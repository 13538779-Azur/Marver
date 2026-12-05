"""time_utils.py —— 时间格式化的两个底层算子

role: 时间处理基元：日期统一成 YYYY-MM-DD、生成分钟级时间戳 YYMMDD_HHMM
not_do: 不读盘、不做时区换算、不判业务日期口径（如交易日）
surface: format_date_to_str(val)；make_timestamp()
debt: 首行注释仍是 Factory/common 旧路径；format_date_to_str 兜底直接 str(val)，异常被吞
"""
import pandas as pd
from datetime import date, datetime

def format_date_to_str(val) -> str | None:
    """
    标准时间转字符串组件。
    兼容 datetime.date, datetime.datetime, pandas.Timestamp, 字符串。
    统一输出 'YYYY-MM-DD' 格式。如果是空值返回 None。
    """
    if val is None or pd.isna(val):
        return None
    
    # 如果已经是普通的字符串且长度为 10，直接返回
    if isinstance(val, str) and len(val) >= 10:
        return val[:10]
        
    try:
        # pd.to_datetime 能吞下几乎所有时间格式
        return pd.to_datetime(val).strftime('%Y-%m-%d')
    except Exception:
        return str(val)  # 兜底，防止报错

def make_timestamp() -> str:
    """纯底层算子：返回分钟级时间戳，格式 YYMMDD_HHMM。"""
    return datetime.now().strftime('%y%m%d_%H%M')
