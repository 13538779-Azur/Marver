# Factory/common/time_utils.py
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
