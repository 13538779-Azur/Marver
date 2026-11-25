# -*- coding: utf-8 -*-
"""algorithm/labels/defs.py —— 标签定义：词表 + 读取 + 校验 + 缓存

标签的阈值、档位、条件树全部来自 params 表；本文件只取和校验，不做判定。
判定在同目录 classify.py 与 valid_eval.py。

对外：
  load(def_version=None)   读 + 校验 + 按 def_version 缓存
  get_levels / get_params / get_rules / get_valids

原 processing/label_defs.py，整体迁入 algorithm/labels/，逻辑未改。
"""
from __future__ import annotations

import json

from infra.core import db
from algorithm.labels.classify import topo_sort

# ═══ 词表（原 levels.py） ═══
DEGREE = ["limit", "extreme", "sharp", "moderate", "slight", "negligible", "flat"]

DIRECTION = {
    "p_change": ["up", "down"],
    "gap":      ["gap_up", "gap_down"],
    "volume":   ["expand", "shrink"],
    "amplitude": ["fluct"],
}

GROUPS = {
    "p_change":  {"input": "pct_change",  "direction": DIRECTION["p_change"]},
    "gap":       {"input": "gap_pct",     "direction": DIRECTION["gap"]},
    "volume":    {"input": "vol_ratio",   "direction": DIRECTION["volume"]},
    "amplitude": {"input": "amplitude",   "direction": DIRECTION["amplitude"]},
}

_REGISTRY = {}


# ═══ 读取 ═══
def fetch(def_version=None) -> dict:
    """按 def_version 取定义原文；不给版本号则取 MAX"""
    if def_version is None:
        r = db.query("SELECT MAX(def_version) AS v FROM params", as_df=True)
        if r is None or r.empty or r.iloc[0]["v"] is None:
            raise RuntimeError("❌ params 表为空")
        def_version = r.iloc[0]["v"]

    rows = db.query(
        "SELECT id, `key`, group_name, kind, cmp, display_name, rule, semantic_key, param_num, param_str "
        "FROM params WHERE def_version = %s ORDER BY id",
        (def_version,), as_df=True,
    )
    if rows is None or rows.empty:
        raise RuntimeError(f"❌ def_version={def_version} 无数据")

    levels, rules, valids, params, display = {}, {}, {}, {}, {}
    for _, row in rows.iterrows():
        key, group, kind = row["key"], row["group_name"], row["kind"]
        if row["display_name"] is not None:
            display[key] = row["display_name"]

        if kind == "band":
            lv = {"key": key}
            if row["cmp"] is not None:
                lv["cmp"] = row["cmp"]
            levels.setdefault(group, []).append(lv)
            if row["param_num"] is not None:
                params.setdefault(group, {})[key] = float(row["param_num"])
        elif kind in ("threshold", "param"):
            if row["param_num"] is not None:
                params.setdefault(group, {})[key] = float(row["param_num"])
            elif row["param_str"] is not None:
                params.setdefault(group, {})[key] = row["param_str"]
        elif kind == "valid":
            rule = row["rule"]
            valids[key] = {
                "rule": json.loads(rule) if isinstance(rule, str) else rule,
                "semantic_key": row["semantic_key"], "group": group,
            }
        elif kind in ("feature", "composite"):
            rule = row["rule"]
            rules[key] = {
                "rule": json.loads(rule) if isinstance(rule, str) else rule,
                "semantic_key": row["semantic_key"],
            }

    return {
        "def_version": def_version,
        "levels": levels, "rules": rules, "valids": valids,
        "params": params, "display": display,
    }


# ═══ 校验 + 缓存 ═══
def load(def_version=None) -> dict:
    """读 + 校验 + 缓存；组内重名、悬空引用、成环一律抛错"""
    def leaves(node):
        if not isinstance(node, dict):
            return
        for k in ("all", "any"):
            if k in node:
                for c in node[k]:
                    yield from leaves(c)
                return
        if "not" in node:
            yield from leaves(node["not"])
            return
        yield node

    defs = fetch(def_version)
    dv = defs["def_version"]
    levels, rules = defs["levels"], defs["rules"]

    for group, lst in levels.items():
        group_seen = set()
        for lv in lst:
            if lv["key"] in group_seen:
                raise ValueError(f"❌ 组 {group} 内重名 key: {lv['key']}")
            group_seen.add(lv["key"])

    for key, meta in rules.items():
        for leaf in leaves(meta["rule"]):
            if "left" in leaf and leaf["left"] not in levels:
                raise ValueError(f"❌ {key} 引用不存在的组: {leaf['left']}")
            if "label" in leaf and leaf["label"] not in rules:
                raise ValueError(f"❌ {key} 引用不存在的标签: {leaf['label']}")

    topo_sort(rules)

    _REGISTRY[dv] = defs
    return defs


def get_levels(def_version, group):
    return _REGISTRY[def_version]["levels"].get(group, [])


def get_params(def_version, group=None):
    p = _REGISTRY[def_version]["params"]
    return p if group is None else p.get(group, {})


def get_rules(def_version):
    return _REGISTRY[def_version]["rules"]


def get_valids(def_version):
    return _REGISTRY[def_version].get("valids", {})
