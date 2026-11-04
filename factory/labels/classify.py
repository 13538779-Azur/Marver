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

    levels: [{"key": "extreme_up"}, ...]，按 seq 有序；可选 "cmp" 覆盖推断
    params: {"extreme_up": 9.8, ...}，缺 key 或 None 的档位跳过

    规则：
      flat 开头       → eq
      负向非最低档     → gte
      负向最低档       → lt
      正向            → gt
    """
    if value is None:
        return None
    last = len(levels) - 1
    for i, level in enumerate(levels):
        threshold = params.get(level["key"])
        if threshold is None:
            continue
        cmp = level.get("cmp")
        if not cmp:
            k = level["key"]
            # 只要是 flat 开头（flat, flat_gap, flat_volume, flat_amplitude）都用 eq
            if k.startswith("flat"):
                cmp = "eq"
            elif k.endswith(("_down", "_shrink")):
                cmp = "lt" if i == last else "gte"
            else:
                cmp = "gt"
        if COMPARE[cmp](value, threshold):
            return level["key"]
    return None