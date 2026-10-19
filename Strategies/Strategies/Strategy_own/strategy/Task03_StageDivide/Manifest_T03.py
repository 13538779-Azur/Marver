# -*- coding: utf-8 -*-
"""Task3 · T3 D0前分析 —— 接口声明"""

MANIFEST = {
    "name": "T03",
    "order": 3,
    "desc": "D0前分析",

    "time_range": True,

    "inputs": [
        {"field": "code",     "source": "ctx",         "required": True},
        {"field": "d0x_t02",  "source": "User_base",   "required": True},
        {"field": "d1_t02",   "source": "User_base",   "required": True},
        {"field": "n_t02",    "source": "User_base",   "required": True},
        {"field": "日期",     "source": "User_daily",  "required": True},
        {"field": "换手率TR", "source": "User_daily",  "required": True},
    ],

    "outputs": [
        {"field": "TAn", "dtype": "INT"},
        {"field": "D2",  "dtype": "DATE"},
        {"field": "PD0", "dtype": "INT"},
        {"field": "PD1", "dtype": "INT"},
        {"field": "PD2", "dtype": "INT"},
        {"field": "PD3", "dtype": "INT"},
    ],
}