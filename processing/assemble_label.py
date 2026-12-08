# -*- coding: utf-8 -*-
"""labels.py —— 标签定义域的装配层

role: 标签定义域的装配层：定义域 → 图事实（build → check → graph），并承接参数保存
not_do: 不写画布词汇、不碰 HTTP、不直接落盘（走 config_request 的 latest_config / save_config）
surface: read_graph()；save_params(payload, description)；ratio_blocked(selections)；CONFIG_NAME
debt: 与 algorithm.labels 的 build/check/graph 三个函数名硬绑，改名要同步改这里
"""
from algorithm.labels import label_defs
from algorithm.labels.utils.shadow_ratio_convert import shadow_ratio_blocked
from infra.support.domain.config_request import latest_config, save_config

CONFIG_NAME = "label_params"


def read_graph() -> dict:
    """定义域 → 图表事实（nodes/edges/rails/labels/problems），不出画布词汇。"""
    raw = latest_config(CONFIG_NAME)
    if not raw:
        raise ValueError("定义域为空，先做一次标签定义保存")
    defs = label_defs.build(raw)
    problems = label_defs.check(defs)
    g = label_defs.graph(defs)
    return {
        "def_version": defs.get("def_version"),
        "nodes": g.get("nodes", []),
        "edges": g.get("edges", []),
        "rails": g.get("rails", []),
        "graph_excluded": g.get("graph_excluded", []),
        "families": g.get("families", {}),
        "labels": g.get("labels", {}),
        "problems": problems,
    }


def save_params(payload: dict, description: str = "") -> dict:
    """以文件为底 merge，只覆盖 rows 的 param_num / enabled。"""
    cur = (latest_config(CONFIG_NAME) or {}).get("payload") or {}
    merged = label_defs.merge(cur, payload)
    r = save_config(CONFIG_NAME, merged, description)
    return {"def_version": r.get("def_version"), "payload": merged}


def ratio_blocked(selections: dict) -> dict:
    """三组占比的合计约束：按定义域档位表算出每列放不下的档（理论边界，不做容差）。"""
    raw = latest_config(CONFIG_NAME) or {}
    groups = (raw.get("payload") or {}).get("groups") or []
    tiers = {
        g.get("name"): [
            {"tier": r.get("key"), "boundary": r.get("param_num")}
            for r in (g.get("rows") or [])
        ]
        for g in groups
    }
    return shadow_ratio_blocked(selections or {}, tiers)
