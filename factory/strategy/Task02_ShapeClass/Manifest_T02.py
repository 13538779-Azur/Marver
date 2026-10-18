# -*- coding: utf-8 -*-
"""Task2 · T2 形态分类 —— 接口声明"""

MANIFEST = {
    "name": "T02",
    "order": 2,
    "desc": "形态分类",

    "time_range": True,

    "inputs": [
        {"field": "code",  "source": "ctx",        "required": True},
        {"field": "日期",  "source": "User_daily", "required": True},
        {"field": "最低",  "source": "User_daily", "required": True},
        {"field": "MA60",  "source": "User_daily", "required": True},
    ],

    "outputs": [
        {"field": "Eva_t02",    "dtype": "VARCHAR(8)"},
        {"field": "n_t02",      "dtype": "INT"},
        {"field": "d0x_t02",    "dtype": "DATE"},
        {"field": "d1_t02",     "dtype": "DATE"},
        {"field": "N_ma20lt60", "dtype": "INT"},
        {"field": "R_ma20lt60", "dtype": "DECIMAL(5,2)"},
        {"field": "feature_code", "dtype": "VARCHAR(12)"},
    ],
}