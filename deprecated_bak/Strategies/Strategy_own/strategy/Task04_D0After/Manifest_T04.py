# -*- coding: utf-8 -*-
"""Task4 · T4 D0后分析 —— 接口声明"""

MANIFEST = {
    "name": "T04",
    "order": 4,
    "desc": "D0后分析",

    "time_range": True,

    "inputs": [
        {"field": "code",     "source": "ctx",        "required": True},
        {"field": "d0x_t02",   "source": "User_base",  "required": True},
        {"field": "日期",     "source": "User_daily", "required": True},
        {"field": "收盘",     "source": "User_daily", "required": True},
        {"field": "换手率TR", "source": "User_daily", "required": True},
        {"field": "TA3",      "source": "User_daily", "required": True},
        {"field": "TA5",      "source": "User_daily", "required": True},
    ],

    "outputs": [
        {"field": "T4_type",  "dtype": "VARCHAR(2)"},
        {"field": "T4_date",  "dtype": "DATE"},
        {"field": "T4_gap",   "dtype": "INT"},
        {"field": "T4_chg",   "dtype": "DECIMAL(10,4)"},
        {"field": "T4_ratio", "dtype": "DECIMAL(10,4)"},
    ],
}