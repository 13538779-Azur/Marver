# -*- coding: utf-8 -*-
"""processing/workflow.py —— 编排：图纸存取 + 图纸 → 执行计划

一张图纸只有两样东西：节点（func）与边（func → func）。
node.id 就是函数名；params 原样透传给算子。

对外只有两个动作：
  build_plan(nodes, edges) -> plan      图纸编译成可执行计划
  存 / 列 / 取                             图纸落盘为 data/work_orders/*.json
"""
from __future__ import annotations

import json
import os

from infra.core.paths import DATA_DIR

WORKFLOW_DIR = os.path.join(DATA_DIR, "work_orders")
os.makedirs(WORKFLOW_DIR, exist_ok=True)


# ═══ 图纸存取 ═══
def save_workflow(name: str, params_json: dict):
    """保存图纸：纯粹写本地 JSON，剔掉运行时元数据"""
    if not name.strip():
        raise ValueError("❌ 图纸名称不能为空")
    clean = {k: v for k, v in params_json.items() if k != "_run_id"}
    path = os.path.join(WORKFLOW_DIR, f"{name}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(clean, f, ensure_ascii=False, indent=2)
    return {"json_saved": True, "path": path}


def list_workflows():
    if not os.path.isdir(WORKFLOW_DIR):
        return []
    names = [f[:-5] for f in os.listdir(WORKFLOW_DIR) if f.endswith(".json")]
    return sorted(names, reverse=True)


def get_workflow(name: str):
    path = os.path.join(WORKFLOW_DIR, f"{name}.json")
    if not os.path.exists(path):
        return None
    with open(path, "r", encoding="utf-8") as f:
        return json.load(f)


# ═══ 图纸 → 执行计划 ═══
def build_plan(nodes, edges) -> dict:
    funcs, node_map = [], {}
    for n in nodes:
        fid = n.get("id") or n.get("func") or n.get("type")
        if not fid:
            raise ValueError("❌ 节点缺 id（应为函数名）")
        if fid in node_map:
            raise ValueError(f"❌ 节点重复: {fid}")
        funcs.append(fid)
        node_map[fid] = n

    in_deg = {f: 0 for f in funcs}
    adj = {f: [] for f in funcs}
    for e in edges:
        s, t = e.get("source"), e.get("target")
        for x in (s, t):
            if x not in node_map:
                raise ValueError(f"❌ 边指向不存在的节点: {x}")
        adj[s].append(t)
        in_deg[t] += 1

    queue = [f for f in funcs if in_deg[f] == 0]
    if not queue:
        raise ValueError("❌ 图纸没有起点，或已成环")
    order = []
    while queue:
        cur = queue.pop(0)
        order.append(cur)
        for nxt in adj[cur]:
            in_deg[nxt] -= 1
            if in_deg[nxt] == 0:
                queue.append(nxt)
    if len(order) != len(funcs):
        raise ValueError(f"❌ 图纸有环，未能全序执行: {order}")

    return {
        "order": order,
        "node": {f: (node_map[f].get("params") or {}) for f in funcs},
        "edges": [{"source": e["source"], "target": e["target"]} for e in edges],
    }


# 旧名别名，等 grep 确认无引用后再删
save_work_order = save_workflow
list_work_orders = list_workflows
get_work_order_params = get_workflow
