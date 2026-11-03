# -*- coding: utf-8 -*-
"""label_registry.py —— 接收定义，校验、建图、按 def_version 缓存"""

from Factory.labels.rule_eval import topo_sort

_REGISTRY = {}


def load(def_version, defs):
    """defs: loader.load() 的返回值。校验后缓存，返回 True / 抛异常"""
    levels = defs["levels"]
    rules = defs["rules"]

    # 校验 1：组内 key 重名
    seen = set()
    for group, lst in levels.items():
        group_seen = set()
        for lv in lst:
            if lv["key"] in group_seen:
                raise ValueError(f"组 {group} 内重名 key: {lv['key']}")
            group_seen.add(lv["key"])
            seen.add(lv["key"])

    # 校验 2：叶子引用必须存在
    for key, meta in rules.items():
        for leaf in _iter_leaves(meta["rule"]):
            if "left" in leaf:
                ref = leaf["left"]
                if ref not in levels:
                    raise ValueError(f"{key} 引用不存在的组: {ref}")
            elif "label" in leaf:
                ref = leaf["label"]
                if ref not in rules:
                    raise ValueError(f"{key} 引用不存在的标签: {ref}")
            # atom 叶子不在这里校验，原子定义单独管理

    # 校验 3：环检测 + 拓扑排序
    topo_sort(rules)

    # TODO: 重义校验（semantic_key）

    _REGISTRY[def_version] = defs
    return True

def get_levels(def_version, group):
    return _REGISTRY[def_version]["levels"].get(group, [])

def get_params(def_version, group=None):
    p = _REGISTRY[def_version]["params"]
    if group is None:
        return p
    return p.get(group, {})

def get_rules(def_version):
    return _REGISTRY[def_version]["rules"]

def get_valids(def_version):
    return _REGISTRY[def_version].get("valids", {})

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