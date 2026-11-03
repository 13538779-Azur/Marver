# -*- coding: utf-8 -*-
"""levels.py —— 档位结构常量（词表 + 组定义），不含任何标签值"""

# 程度词（从强到弱）
DEGREE = ["limit", "extreme", "sharp", "moderate", "slight", "negligible", "flat"]

# 方向词
DIRECTION = {
    "p_change": ["up", "down"],
    "gap":      ["gap_up", "gap_down"],
    "volume":   ["expand", "shrink"],
    "amplitude": ["fluct"],
}

# 组定义：组名 → 输入字段 + 方向词
GROUPS = {
    "p_change":  {"input": "pct_change",  "direction": DIRECTION["p_change"]},
    "gap":       {"input": "gap_pct",      "direction": DIRECTION["gap"]},
    "volume":    {"input": "vol_ratio",    "direction": DIRECTION["volume"]},
    "amplitude": {"input": "amplitude",    "direction": DIRECTION["amplitude"]},
}