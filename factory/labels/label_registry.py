# -*- coding: utf-8 -*-
"""label_registry.py —— 接收定义，校验、建图、按 def_version 缓存"""

_REGISTRY = {}


def load(def_version, defs):
    """defs: loader.load() 的返回值。校验后缓存，返回 True / 抛异常"""
    levels = defs["levels"]
    rules = defs["rules"]

    # 校验 1：key 重名
    seen = set()
    for group, lst in levels.items():
        for lv in lst:
            if lv["key"] in seen:
                raise ValueError(f"重名 key: {lv['key']}")
            seen.add(lv["key"])

    # 校验 2：复合标签引用的 key 必须存在
    all_keys = seen | set(rules.keys())
    for key, meta in rules.items():
        for leaf in _iter_leaves(meta["rule"]):
            ref = leaf["left"]
            if ref not in levels and ref not in rules:
                raise ValueError(f"{key} 引用不存在的标签: {ref}")

    # TODO: 环检测（复合标签互相引用）
    # TODO: 重义校验（semantic_key）

    _REGISTRY[def_version] = defs
    return True


def get_levels(def_version, group):
    return _REGISTRY[def_version]["levels"].get(group, [])


def get_params(def_version):
    return _REGISTRY[def_version]["params"]


def get_rules(def_version):
    return _REGISTRY[def_version]["rules"]


def _iter_leaves(node):
    """遍历条件树，产出所有叶子节点"""
    if "all" in node:
        for c in node["all"]:
            yield from _iter_leaves(c)
    elif "any" in node:
        for c in node["any"]:
            yield from _iter_leaves(c)
    elif "not" in node:
        yield from _iter_leaves(node["not"])
    else:
        yield node