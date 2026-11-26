# -*- coding: utf-8 -*-
"""algorithm/labels/label_defs.py —— 定义域：装载 + 校验 + 图。

职责边界
只做：把 label_get 的原文整理成定义域（rails / labels）、校验它、投影成 Echarts 的 nodes/edges。
不做：不碰数值（label_classify 做）、不跑标签（label_apply 做）、不读文件（label_get 做）、不碰业务数据表，也不出画布口径。

定义域
  defs = {
    "def_version": str|None,
    "rails":  { <rail>: {"kind": str, "tiers": [{"tier","boundary","display","enabled"}], "by_tier": {tier: tier节点}} },
    "labels": { <key>: {"display": str, "rule": dict} },
  }

kind 五值：signed / oneway / ratio / percent / rail_boolean
档位边界共用的既有设计：档位倒序排列，顶部档用严格 lt 表示越界，flat 用 eq 表示"恰好等于"，
中间档按位置取开闭。同一数值出现两次是有意的边界共用，禁止拆成区间。

percent 类（kline_body_ratio）属异构档，图里显式排除并列入 graph_excluded，不静默丢点。
画布口径（哪一档画在第几行、平盘在哪、事实区怎么接）不在本文件 —— 属前端 graphToLadder.slotOf。
"""
from __future__ import annotations

# rail → kind。rail 清单本身是定义域的一部分，缺一条就报错，不做隐式推断。
KIND = {
    "close_pct": "signed",
    "open_pct": "signed",
    "high_pct": "signed",
    "low_pct": "signed",
    "body": "signed",
    "amplitude": "oneway",
    "upper_shadow": "oneway",
    "lower_shadow": "oneway",
    "turnover_dod": "ratio",
    "turnover_ma5": "ratio",
    "kline_body_ratio": "percent",
    "boolean": "rail_boolean",
}
KINDS = {"signed", "oneway", "ratio", "percent", "rail_boolean"}
MONOTONE = {"signed", "oneway", "percent"}   # 只有这三种的边界必须单调不增

GRAPH_EXCLUDED_KINDS = {"percent"}            # 异构档不进图，显式排除


def _flag(v) -> bool:
    """定义文件里的 enabled：缺省视为启用，兼容 1/0 与 "true"/"false"。"""
    if v is None:
        return True
    if isinstance(v, str):
        return v.strip().lower() in ("1", "true", "yes", "on")
    return bool(v)


def build(raw: dict) -> dict:
    """原文 → 定义域。形状问题一律抛错，不静默补齐。"""
    groups = (raw.get("payload") or {}).get("groups") or []
    labels_raw = (raw.get("payload") or {}).get("labels") or []

    rails: dict = {}
    for g in groups:
        name = g.get("name")
        if not name:
            raise ValueError("❌ 定义域里有 rail 缺 name")
        tiers: list = []
        for r in g.get("rows") or []:
            if not r.get("key"):
                raise ValueError(f"❌ rail {name} 有 tier 缺 key")
            tiers.append({
                "tier": r.get("key"),
                "boundary": r.get("param_num"),
                "display": r.get("display_name"),
                "enabled": _flag(r.get("enabled")),
            })
        rails[name] = {
            "kind": KIND.get(name, "?"),
            "tiers": tiers,
            "by_tier": {t["tier"]: t for t in tiers},
        }

    labels: dict = {}
    for l in labels_raw:
        key = l.get("key")
        if not key:
            raise ValueError("❌ 定义域里有 label 缺 key")
        labels[key] = {"display": l.get("display_name"), "rule": l.get("rule")}

    return {"def_version": raw.get("def_version"), "rails": rails, "labels": labels}


# ═══ 校验 ═══
def check(defs: dict) -> list[dict]:
    """返回问题清单，[] 表示通过。前端编辑时即时调用。"""
    from .label_classify import topo  # 延迟导入，避免模块级循环

    problems: list[dict] = []

    def add(where: str, msg: str) -> None:
        problems.append({"where": where, "msg": msg})

    # rails
    for name, rd in (defs.get("rails") or {}).items():
        kind = rd.get("kind")
        if kind not in KINDS:
            add(name, f"kind 未登记（{kind}）")
        tiers = rd.get("tiers") or []
        if not tiers and kind != "rail_boolean":
            add(name, "tier 为空")
        seen = set()
        for t in tiers:
            if t["tier"] in seen:
                add(name, f"tier 重名：{t['tier']}")
            seen.add(t["tier"])
            if kind != "rail_boolean" and t["boundary"] is None:
                add(name, f"tier 缺 boundary：{t['tier']}")
        if kind in MONOTONE and tiers:
            last = None
            for t in tiers:
                b = t["boundary"]
                if b is None:
                    continue
                if last is not None and b > last:
                    add(name, f"boundary 未单调递减：{t['tier']}={b} 在 {last} 之后")
                last = b

    # labels
    for key, ld in (defs.get("labels") or {}).items():
        rule_body = ld.get("rule")
        if not isinstance(rule_body, dict):
            add(key, "rule 不是对象")
            continue
        for rail, tier in _leaves(rule_body):
            rd = (defs.get("rails") or {}).get(rail)
            if not rd:
                add(key, f"叶子引用不存在的 rail：{rail}")
                continue
            if tier not in rd["by_tier"]:
                add(key, f"叶子引用不存在的 tier：{rail}.{tier}")
        for ref in _refs(rule_body):
            if ref not in (defs.get("labels") or {}):
                add(key, f"引用不存在的标签：{ref}")

    try:
        topo(defs.get("labels") or {})
    except ValueError as e:
        add("labels", str(e))

    return problems


def _leaves(node) -> list[tuple[str, str]]:
    out: list[tuple[str, str]] = []
    if not isinstance(node, dict):
        return out
    for k in ("all", "any"):
        if k in node:
            for c in node[k]:
                out += _leaves(c)
            return out
    if "not" in node:
        return _leaves(node["not"])
    if "rail" in node and "tier" in node:
        out.append((node["rail"], node["tier"]))
    return out


def _refs(node) -> list[str]:
    out: list[str] = []
    if not isinstance(node, dict):
        return out
    for k in ("all", "any"):
        if k in node:
            for c in node[k]:
                out += _refs(c)
            return out
    if "not" in node:
        return _refs(node["not"])
    if "label" in node:
        out.append(node["label"])
    return out


# ═══ 图（Echarts） ═══
def graph(defs: dict) -> dict:
    """定义域 → {nodes, edges, rails, graph_excluded}。

    只出定义域事实，不出画布口径：
    nodes：L1 实体点（rail.tier，layer=1）+ 标签点（label key，layer=grade）
    edges：每片叶子连到它所属的标签；被引用的标签也连一条
    rails：每列口径（kind + 每档 seq/boundary/display/enabled），不含槽位
    graph_excluded：不参与图的 rail（异构档），显式列出
    """
    from .label_classify import grade

    nodes: list[dict] = []
    rails_meta: list[dict] = []
    excluded: list[str] = []

    for rail, rd in (defs.get("rails") or {}).items():
        kind = rd.get("kind")
        if kind in GRAPH_EXCLUDED_KINDS:
            excluded.append(rail)

        tiers_meta: list[dict] = []
        for seq, t in enumerate(rd.get("tiers") or []):
            tiers_meta.append({
                "tier": t["tier"],
                "seq": seq,
                "boundary": t["boundary"],
                "display": t["display"],
                "enabled": t["enabled"],
            })
            nodes.append({
                "id": f"{rail}.{t['tier']}",
                "rail": rail,
                "tier": t["tier"],
                "display": t["display"],
                "layer": 1,
            })

        rails_meta.append({"name": rail, "kind": kind, "tiers": tiers_meta})

    edges: list[dict] = []
    for key, ld in (defs.get("labels") or {}).items():
        rule_body = ld.get("rule")
        n = grade(rule_body, defs) if isinstance(rule_body, dict) else 0
        nodes.append({"id": key, "label": True, "display": ld.get("display"), "layer": n})
        for rail, tier in _leaves(rule_body):
            edges.append({"from": f"{rail}.{tier}", "to": key})
        for ref in _refs(rule_body):
            edges.append({"from": ref, "to": key})

    return {
        "nodes": nodes,
        "edges": edges,
        "rails": rails_meta,
        "graph_excluded": excluded,
    }
