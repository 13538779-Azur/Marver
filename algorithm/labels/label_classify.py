# -*- coding: utf-8 -*-
"""algorithm/labels/label_classify.py —— 数值折档 + 规则树求值 + 分级。

职责边界
  只做：fold（数值 → tier）、rule（条件树求值）、grade（叶子计数）、topo（依赖排序）。
  不做：不读文件（label_get 做）、不画图不校验定义域（label_defs 做）、不批量跑表（label_apply 做）。

比较语义沿用既有口径（原 classify_atom）：
  档位按定义域顺序（倒序）遍历，先命中先返回；
  cmp 默认：key 以 flat 开头 → eq；key 以 _down/_shrink 结尾 → 末档 lt、其余 gte；其余 gt。
  这是历史边界设计，不在这里改。

rule 形状（五叶子只留两种）
  {"all": [...]} | {"any": [...]} | {"not": {...}} | {"rail","tier"} | {"label": <key>}
  atom / valid 叶子已废：valid 属算子域，布尔事实由 rail_boolean 组的 tier 承担。

role: 数值折档（fold）+ 规则树求值（rule）+ 叶子计数分级（grade）+ 依赖排序（topo）
not_do: 不读文件（label_get）、不校验定义域不画图（label_defs）、不批量跑表（label_apply）
surface: fold(value, rail, defs) / rule(node, vals, label_results) / grade(node, defs) / topo(labels)
debt: 未见（146 行纯计算）
"""
from __future__ import annotations

import operator

COMPARE = {"gt": operator.gt, "gte": operator.ge, "lt": operator.lt, "lte": operator.le, "eq": operator.eq}


# ═══ 数值 → tier ═══
def _cmp_of(tier_key: str, is_last: bool) -> str:
    if tier_key.startswith("flat"):
        return "eq"
    if tier_key.endswith(("_down", "_shrink")):
        return "lt" if is_last else "gte"
    return "gt"


def fold(value, rail: str, defs: dict) -> str | None:
    """一个数值 → 它在该 rail 上的 tier；没命中任何档返回 None（该档视为 False）。"""
    if value is None or value != value:          # None / NaN
        return None
    rd = (defs.get("rails") or {}).get(rail)
    if not rd:
        raise ValueError(f"❌ 未登记的 rail: {rail}")

    tiers = rd["tiers"]
    last = len(tiers) - 1
    for i, t in enumerate(tiers):
        b = t["boundary"]
        if b is None:
            continue
        if COMPARE[_cmp_of(t["tier"], i == last)](value, float(b)):
            return t["tier"]
    return None


# ═══ 条件树求值 ═══
def rule(node, vals: dict, label_results: dict | None = None) -> bool:
    """vals: {"rail.tier": True, ...}；label_results: 已算出的标签。"""
    if not isinstance(node, dict):
        return False
    if label_results is None:
        label_results = {}

    if "all" in node:
        return all(rule(c, vals, label_results) for c in node["all"])
    if "any" in node:
        return any(rule(c, vals, label_results) for c in node["any"])
    if "not" in node:
        return not rule(node["not"], vals, label_results)
    if "label" in node:
        return bool(label_results.get(node["label"], False))
    if "rail" in node and "tier" in node:
        return bool(vals.get(f"{node['rail']}.{node['tier']}", False))
    return False


# ═══ 分级：叶子计数，引用递归展开 ═══
def grade(node, defs: dict) -> int:
    """规则树展开后的叶子总数。L1 原子、L2 两条、L3 三条（引用按其自身叶子数计入）。"""
    return _count(node, defs, set())


def _count(node, defs: dict, path: set) -> int:
    if not isinstance(node, dict):
        return 0
    if "all" in node:
        return sum(_count(c, defs, path) for c in node["all"])
    if "any" in node:
        return sum(_count(c, defs, path) for c in node["any"])
    if "not" in node:
        return _count(node["not"], defs, path)
    if "label" in node:
        ref = node["label"]
        if ref in path:
            raise ValueError(f"❌ 标签引用成环: {ref}")
        ld = (defs.get("labels") or {}).get(ref)
        if not ld or not isinstance(ld.get("rule"), dict):
            return 0
        return _count(ld["rule"], defs, path | {ref})
    if "rail" in node and "tier" in node:
        return 1
    return 0


# ═══ 依赖排序 ═══
def topo(labels: dict) -> list[str]:
    """按标签间依赖排序（只算 label 叶子），有环或缺引用一律抛错。"""
    deps: dict = {}
    for key, ld in labels.items():
        body = ld.get("rule")
        s: set = set()
        _collect(body, s)
        deps[key] = s

    order: list[str] = []
    seen: set = set()
    visiting: set = set()

    def visit(k: str) -> None:
        if k in seen:
            return
        if k in visiting:
            raise ValueError(f"❌ 标签依赖成环: {k}")
        visiting.add(k)
        for dep in deps.get(k, ()):
            if dep not in labels:
                raise ValueError(f"❌ {k} 引用不存在的标签: {dep}")
            visit(dep)
        visiting.discard(k)
        seen.add(k)
        order.append(k)

    for k in labels:
        visit(k)
    return order


def _collect(node, out: set) -> None:
    if not isinstance(node, dict):
        return
    for k in ("all", "any"):
        if k in node:
            for c in node[k]:
                _collect(c, out)
            return
    if "not" in node:
        _collect(node["not"], out)
        return
    if "label" in node:
        out.add(node["label"])
