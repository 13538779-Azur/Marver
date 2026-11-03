# -*- coding: utf-8 -*-
"""loader.py —— 读标签定义表和参数表，组装后交给 label_registry

当前用内存 dict 模拟表，接库后替换 _read_defs / _read_params。
"""

# 模拟标签定义表（将来 SELECT * FROM labels WHERE def_version = ?）
_MOCK_DEFS = {
    "261103_1400": [
        # 三级：涨跌组
        {"key": "p_limit_up",    "group": "p_change",  "level": 3, "seq": 1,  "cmp": "gte", "value": "涨停",    "rule": None, "semantic_key": "price:limit_up"},
        {"key": "p_sharp_up",    "group": "p_change",  "level": 3, "seq": 2,  "cmp": "gt",  "value": "强烈涨",  "rule": None, "semantic_key": "price:sharp_up"},
        {"key": "p_flat",        "group": "p_change",  "level": 3, "seq": 6,  "cmp": "eq",  "value": "平",      "rule": None, "semantic_key": "price:flat"},
        {"key": "p_limit_down",  "group": "p_change",  "level": 3, "seq": 11, "cmp": "lt",  "value": "跌停",    "rule": None, "semantic_key": "price:limit_down"},
        # 三级：量能组
        {"key": "v_extreme_shrink", "group": "volume", "level": 3, "seq": 11, "cmp": "lt", "value": "极端缩量", "rule": None, "semantic_key": "volume:extreme_shrink"},
        # 二级：复合标签（示例）
        {"key": "X_ShrinkSurge", "group": "price_volume", "level": 2, "seq": None, "cmp": None, "value": "缩量大涨", "rule": {"all": [{"left": "p_change", "eq": "p_sharp_up"}, {"left": "volume", "eq": "v_extreme_shrink"}]}, "semantic_key": "behavior:shrink_surge"},
    ],
}

# 模拟参数表（将来 SELECT * FROM params WHERE def_version = ?）
_MOCK_PARAMS = {
    "261103_1400": {
        "p_limit_up": 9.8, "p_sharp_up": 5.0, "p_flat": 0.0, "p_limit_down": -9.8,
        "v_extreme_shrink": 0.56,
    },
}


def load(def_version=None):
    """读标签定义和参数，返回 {def_version, levels, rules, params}"""
    if def_version is None:
        def_version = max(_MOCK_DEFS.keys())
    defs = _MOCK_DEFS.get(def_version, [])
    params = _MOCK_PARAMS.get(def_version, {})

    levels = {}   # group → 有序档位列表
    rules = {}    # key → rule（复合标签）
    for d in defs:
        if d["level"] == 3:
            levels.setdefault(d["group"], []).append({"key": d["key"], "cmp": d["cmp"], "seq": d["seq"]})
        elif d["level"] == 2:
            rules[d["key"]] = {"rule": d["rule"], "semantic_key": d["semantic_key"]}

    for g in levels:
        levels[g].sort(key=lambda x: x["seq"])
        for lv in levels[g]:
            lv.pop("seq", None)

    return {"def_version": def_version, "levels": levels, "rules": rules, "params": params}