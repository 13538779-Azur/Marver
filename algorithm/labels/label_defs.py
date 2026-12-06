# -*- coding: utf-8 -*-
"""algorithm/labels/label_defs.py —— 定义域：装载 + 校验 + 图。

职责边界
只做：把 label_get 的原文整理成定义域（rails / labels）、校验它、投影成 Echarts 的 nodes/edges。
不做：不碰数值（label_classify 做）、不跑标签（label_apply 做）、不读文件（label_get 做）、不碰业务数据表，也不出画布口径。

定义域
  defs = {
    "def_version": str|None,
    "rails":  { <rail>: {"kind","side","in_graph","monotone",
                          "tiers": [{"tier","boundary","display","enabled"}],
                          "by_tier": {tier: tier节点}} },
    "labels": { <key>: {"display": str, "rule": dict} },
  }

四列事实，各有各的读者，不许互相兼任
  kind      业务族：price / volume / kline / boolean   —— 只看语义与分组，不参与判定
  side      档位形状，纯画布口径：both / up_only / fact  —— 前端 slotOf 用
  in_graph  是否进图                                   —— graph() 用它出 graph_excluded
  monotone  边界是否必须单调不增                        —— check() 用它校验

档位边界共用的既有设计：档位倒序排列，顶部档用严格 lt 表示越界，flat 用 eq 表示"恰好等于"，
中间档按位置取开闭。同一数值出现两次是有意的边界共用，禁止拆成区间。

画布口径（哪一档画在第几行、平盘在哪）不在本文件 —— 属前端 graphToLadder.slotOf。

role: 定义域装配：把 label_get 原文整理成 rails / labels、校验它、投影成 Echarts 的 nodes/edges，并支持 merge 补丁
not_do: 不碰数值（label_classify）、不跑标签（label_apply）、不读文件（label_get）、不碰业务数据表
surface: build(raw) / check(defs) / graph(defs) / merge(current, patch)
debt: 未见（319 行，纯内存装配）
"""
from __future__ import annotations

FAMS = {"price", "volume", "kline", "boolean"}
SIDES = {"both", "up_only", "fact"}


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

        kind = g.get("kind")
        if kind not in FAMS:
            raise ValueError(f"❌ rail {name} 的 kind 不在四族（{kind}）")
        side = g.get("side")
        if side not in SIDES:
            raise ValueError(f"❌ rail {name} 的 side 不合法（{side}）")
        in_graph = bool(g.get("in_graph", True))
        monotone = bool(g.get("monotone", False))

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
            "kind": kind,
            "display_name": g.get("display_name") or name,
            "order": g.get("order"),
            "side": side,
            "in_graph": in_graph,
            "monotone": monotone,
            "tiers": tiers,
            "by_tier": {t["tier"]: t for t in tiers},
        }

    labels: dict = {}
    for l in labels_raw:
        key = l.get("key")
        if not key:
            raise ValueError("❌ 定义域里有 label 缺 key")
        labels[key] = {"display": l.get("display_name"), "rule": l.get("rule")}

    families = (raw.get("payload") or {}).get("families") or {}
    return {"def_version": raw.get("def_version"), "rails": rails, "labels": labels, "families": families}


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
        side = rd.get("side")
        if kind not in FAMS:
            add(name, f"kind 未登记（{kind}）")
        if side not in SIDES:
            add(name, f"side 不合法（{side}）")
        tiers = rd.get("tiers") or []
        if not tiers and side != "fact":
            add(name, "tier 为空")
        seen = set()
        for t in tiers:
            if t["tier"] in seen:
                add(name, f"tier 重名：{t['tier']}")
            seen.add(t["tier"])
            if side != "fact" and t["boundary"] is None:
                add(name, f"tier 缺 boundary：{t['tier']}")
        if rd.get("monotone") and tiers:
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
    """定义域 → {nodes, edges, rails, graph_excluded, families, labels}。

    只出定义域事实，不出画布口径：
    nodes：L1 实体点（rail.tier，layer=1）+ 标签点（label key，layer=grade）
    edges：每片叶子连到它所属的标签；被引用的标签也连一条
    rails：每列口径（kind/side/in_graph/monotone + 每档 seq/boundary/display/enabled）
    graph_excluded：in_graph=false 的 rail，显式列出
    """
    from .label_classify import grade

    nodes: list[dict] = []
    rails_meta: list[dict] = []
    excluded: list[str] = []

    for rail, rd in (defs.get("rails") or {}).items():
        if not rd.get("in_graph", True):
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

        rails_meta.append({
            "name": rail,
            "kind": rd.get("kind"),
            "display_name": rd.get("display_name"),
            "order": rd.get("order"),
            "side": rd.get("side"),
            "in_graph": rd.get("in_graph", True),
            "monotone": rd.get("monotone", False),
            "tiers": tiers_meta,
        })

    edges: list[dict] = []
    labels_meta: dict = {}
    for key, ld in (defs.get("labels") or {}).items():
        rule_body = ld.get("rule")
        n = grade(rule_body, defs) if isinstance(rule_body, dict) else 0
        labels_meta[key] = {"display": ld.get("display"), "grade": n}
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
        "families": defs.get("families") or {},
        "labels": labels_meta,
    }


def merge(current: dict, patch: dict) -> dict:
    """把前端改动合并进定义域：只接受 groups[*].rows[*] 的 param_num / enabled。

    kind / side / in_graph / monotone / order / display_name / families 等元数据
    一律以 current 为准，请求体里出现也不采纳——这些事实的所有权在后端。
    未知组、未知档一律忽略（不新增结构）。
    """
    import copy
    out = copy.deepcopy(current or {})
    cur_groups = {g.get("name"): g for g in (out.get("groups") or [])}
    for pg in (patch or {}).get("groups") or []:
        cg = cur_groups.get(pg.get("name"))
        if cg is None:
            continue
        row_map = {r.get("key"): r for r in (cg.get("rows") or [])}
        for pr in pg.get("rows") or []:
            cr = row_map.get(pr.get("key"))
            if cr is None:
                continue
            if "param_num" in pr:
                cr["param_num"] = pr["param_num"]
            if "enabled" in pr:
                cr["enabled"] = pr["enabled"]

    # 标签：按 key 合并，新 key 追加；user_group / display_name / rule 随标签透传
    if isinstance((patch or {}).get("labels"), list):
        out_labels = out.get("labels")
        if not isinstance(out_labels, list):
            out_labels = list(out_labels or [])
        idx = {x.get("key"): i for i, x in enumerate(out_labels) if isinstance(x, dict)}
        for pl in patch["labels"] or []:
            if not isinstance(pl, dict):
                continue
            k = pl.get("key")
            if not k:
                continue
            if k in idx:
                out_labels[idx[k]] = {**out_labels[idx[k]], **copy.deepcopy(pl)}
            else:
                out_labels.append(copy.deepcopy(pl))
                idx[k] = len(out_labels) - 1
        out["labels"] = out_labels

    # 用户组注册表：独立于定义域的 groups，按并集去重追加
    ug_patch = (patch or {}).get("user_groups")
    if isinstance(ug_patch, list):
        out_ug = list(out.get("user_groups") or [])
        for g in ug_patch:
            if isinstance(g, str) and g.strip() and g.strip() not in out_ug:
                out_ug.append(g.strip())
        out["user_groups"] = out_ug

    # 用户组注册表：显式移除（改名/删组用；新增仍是并集追加）
    ug_remove = (patch or {}).get("user_groups_remove")
    if isinstance(ug_remove, list) and ug_remove:
        out["user_groups"] = [
            n for n in (out.get("user_groups") or []) if n not in ug_remove
        ]

    return out
