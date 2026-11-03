# -*- coding: utf-8 -*-
"""classify.py —— 值 + 有序档位 + 参数 → 档位 key"""
import operator

COMPARE = {
    "gt":  operator.gt,
    "gte": operator.ge,
    "lt":  operator.lt,
    "lte": operator.le,
    "eq":  operator.eq,
}


def classify(value, levels, params):
    """从高到低遍历档位，先命中先返回 key。

    levels: [{"key": "p_limit_up", "cmp": "gte"}, ...]，按 seq 有序
    params: {"p_limit_up": 9.8, ...}，缺 key 或 None 的档位跳过
    """
    if value is None:
        return None
    for level in levels:
        threshold = params.get(level["key"])
        if threshold is None:
            continue
        if COMPARE[level["cmp"]](value, threshold):
            return level["key"]
    return None