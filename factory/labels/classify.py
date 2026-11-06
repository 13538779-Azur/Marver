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


def _collect_label_deps(rule, deps):
    """从条件树里收集所有 label 叶子，作为依赖"""
    if not isinstance(rule, dict):
        return
    if "all" in rule:
        for c in rule["all"]:
            _collect_label_deps(c, deps)
    elif "any" in rule:
        for c in rule["any"]:
            _collect_label_deps(c, deps)
    elif "not" in rule:
        _collect_label_deps(rule["not"], deps)
    elif "label" in rule:
        deps.add(rule["label"])


def topo_sort(labels_def):
    """按依赖关系排序，返回可计算顺序；有环抛异常"""
    deps = {}
    for key, d in labels_def.items():
        rule = d.get("rule")
        if rule:
            s = set()
            _collect_label_deps(rule, s)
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
