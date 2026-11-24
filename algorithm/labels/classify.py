# -*- coding: utf-8 -*-
"""classify.py —— 标签规则解释器。

所有阈值、档位、组合条件、依赖关系都在 params 表；本文件只做解释执行。

三层：
  classify_atom:  原子级，值 + 有序档位 + 阈值 → 档位 key
  classify_rule:  组合级，条件树（all/any/not + 四种叶子）→ bool
  classify_label: 批量，按拓扑序跑所有标签
"""
import operator

COMPARE = {
    "gt":  operator.gt,
    "gte": operator.ge,
    "lt":  operator.lt,
    "lte": operator.le,
    "eq":  operator.eq,
}


def classify_atom(value, levels, params):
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
            if k.startswith("flat"):
                cmp = "eq"
            elif k.endswith(("_down", "_shrink")):
                cmp = "lt" if i == last else "gte"
            else:
                cmp = "gt"
        if COMPARE[cmp](value, threshold):
            return level["key"]
    return None


classify_atom.__contract__ = {
    "display_name": "原子档位判定",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"levels": "有序档位清单", "params": "档位阈值 key → 数值"},
    "emit": ["band_key"],
    "depend_on": [],
    "rules": ["从高到低遍历，先命中先返回", "cmp 缺省时按 flat/_down/_shrink/正向推断"],
}

def classify_rule(node, band_results, atom_results, label_results, valid_results=None):
    """递归求值一棵条件树。

    band_results:  {"p_change": "p_limit_zone", ...}
    atom_results:  {"close_eq_high": True, ...}
    label_results: {"p_limit_up": True, ...}，已算出的标签结果
    valid_results: {"share_cap_valid": "valid"/"edge"/"adversarial"/"failed", ...}
    """
    if not isinstance(node, dict):
        return False
    if valid_results is None:
        valid_results = {}

    if "all" in node:
        return all(classify_rule(c, band_results, atom_results, label_results, valid_results) for c in node["all"])
    if "any" in node:
        return any(classify_rule(c, band_results, atom_results, label_results, valid_results) for c in node["any"])
    if "not" in node:
        return not classify_rule(node["not"], band_results, atom_results, label_results, valid_results)

    # 叶子 1：分档结果
    if "left" in node:
        return band_results.get(node["left"]) == node.get("eq")
    # 叶子 2：原子条件
    if "atom" in node:
        return bool(atom_results.get(node["atom"], False))
    # 叶子 3：其他标签结果
    if "label" in node:
        return bool(label_results.get(node["label"], False))
    # 叶子 4：valid 三段
    if "valid" in node:
        return valid_results.get(node["valid"]) == node.get("eq")

    return False


classify_rule.__contract__ = {
    "display_name": "条件树求值",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"node": "条件树（all/any/not 与四种叶子）"},
    "emit": ["rule_result"],
    "depend_on": [],
    "rules": ["非 dict 一律 False", "四种叶子：left/atom/label/valid"],
}

def topo_sort(labels_def):
    """按依赖关系排序，返回可计算顺序；有环抛异常"""
    def collect(rule, deps):
        if not isinstance(rule, dict):
            return
        if "all" in rule:
            for c in rule["all"]:
                collect(c, deps)
        elif "any" in rule:
            for c in rule["any"]:
                collect(c, deps)
        elif "not" in rule:
            collect(rule["not"], deps)
        elif "label" in rule:
            deps.add(rule["label"])

    deps = {}
    for key, d in labels_def.items():
        rule = d.get("rule")
        if rule:
            s = set()
            collect(rule, s)
            deps[key] = s
        else:
            deps[key] = set()

    order, seen, visiting = [], set(), set()

    def visit(k):
        if k in seen:
            return
        if k in visiting:
            raise ValueError(f"标签依赖成环: {k}")
        visiting.add(k)
        for dep in deps.get(k, ()):
            if dep not in labels_def:
                raise ValueError(f"{k} 引用不存在的标签: {dep}")
            visit(dep)
        visiting.discard(k)
        seen.add(k)
        order.append(k)

    for k in labels_def:
        visit(k)
    return order


topo_sort.__contract__ = {
    "display_name": "标签拓扑序",
    "slot": "",
    "status": "draft",
    "guard": "raise",
    "params": {},
    "emit": ["label_order"],
    "depend_on": [],
    "rules": ["引用不存在的标签抛 ValueError", "成环抛 ValueError"],
}

def classify_label(labels_def, band_results, atom_results, valid_results=None):
    """按拓扑顺序计算所有 feature/composite 标签，返回 {key: bool}

    band/atom/valid 类型不在这里算：
      - band 的档位结果由 classify_atom 产出
      - atom 的结果由外部算好
      - valid 的结果由 valid_eval 产出
    """
    results = {}
    for key in topo_sort(labels_def):
        d = labels_def[key]
        if d.get("kind") in ("band", "atom", "valid"):
            continue
        rule = d.get("rule")
        if rule is None:
            continue
        results[key] = classify_rule(rule, band_results, atom_results, results, valid_results)
    return results


classify_label.__contract__ = {
    "display_name": "标签批量判定",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["label_results"],
    "depend_on": ["topo_sort", "classify_rule"],
    "rules": ["band/atom/valid 三类不在此计算", "按 topo_sort 顺序逐条求值"],
}
