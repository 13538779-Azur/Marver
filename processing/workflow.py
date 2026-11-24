# -*- coding: utf-8 -*-
"""processing/workflow.py —— 编排：图纸 → 执行计划

图纸只有两样东西：节点（func）与边（func → func）。
node.id 就是函数名；params 原样透传给算子。
存与取在 infra/support/config_store.py（本地，稳定后写表）。

plan：
  order  [func, ...]      拓扑序
  node   {func: params}
  edges  [{source, target}]
"""
from __future__ import annotations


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
