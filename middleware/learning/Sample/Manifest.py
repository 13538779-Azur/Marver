# -*- coding: utf-8 -*-
"""Sample · 接口声明"""

# 需要从 Qlib 读取的原始时间序列字段
QLIB_FIELDS = ["$close", "$volume", "$turnover"]

# 需要从 Marver 数据库 (User_base) 读取的静态标签字段 (或对齐后的日线字段)
MARVER_FIELDS = ["Eva_t02", "n_t02"] 

# 需要在 Strategy 里基于原始字段生成的技术特征列表
FEATURE_COLS = [
    "return",       # 每日收益率
    "turnover_ma5", # 5日平均换手率
    "vol_ma5"       # 5日平均成交量
]
