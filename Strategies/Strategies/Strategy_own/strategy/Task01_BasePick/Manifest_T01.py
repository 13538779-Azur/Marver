# -*- coding: utf-8 -*-
"""Task01 · T01 初选 —— 接口声明"""

MANIFEST = {
    "name": "T01",
    "order": 1,
    "desc": "初选+收益评估",

    "time_range": True,

    "inputs": [
        {"field": "code",   "source": "User_base",  "required": True},
        {"field": "share",  "source": "概要",       "required": True},
        {"field": "日期",   "source": "User_daily", "required": True},
        {"field": "收盘",   "source": "User_daily", "required": True},
    ],

    "outputs": [
        # ── 公共字段（无后缀）──
        {"field": "share",             "dtype": "DECIMAL(12,2)"},
        {"field": "mkt_cap",           "dtype": "DECIMAL(12,2)"},
        # ── T01 专有 ──
        {"field": "Eva_t01",           "dtype": "VARCHAR(8)"},
        # ── GE 依赖 ──
        {"field": "D_start_t01",       "dtype": "DATE"},
        {"field": "close_D_start_t01", "dtype": "DECIMAL(10,4)"},
        # ── GE 产出 ──
        {"field": "D_end_t01",         "dtype": "DATE"},
        {"field": "close_D_end_t01",   "dtype": "DECIMAL(10,4)"},
        {"field": "Cum_t01",           "dtype": "DECIMAL(5,2)"},
        {"field": "GE_t01",            "dtype": "VARCHAR(2)"},
        {"field": "i_t01",             "dtype": "INT"},
    ],
}