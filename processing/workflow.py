# -*- coding: utf-8 -*-
"""workflow.py —— 编排：图纸 → 执行计划 / 静态校验

role: 编排：图纸 → 执行计划（build_plan）、静态校验转发（check_plan）、装载 registry、跑 DAG
not_do: 不实现算子、不判单文件契约（registry）、不做 HTTP、不写盘（store 域）
surface: build_plan(nodes, edges)；check_plan；load_registry()；last_file(nodes)；run_dag(nodes, edges, work_plan, universe, code)；INIT_FIELDS
debt: check_plan 只是把 plan_check.check_plan 转一层；last_file 由 api 层试提，位置未定

plan：
order  [func, ...]      拓扑序
node   {func: params}
edges  [{source, target}]
"""
from __future__ import annotations

from processing.runner import err_text

# 初始上下文里天然可用的列（由 Processing 在运行前注入）
INIT_FIELDS = {"code", "df", "summary"}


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


# ═══ 静态校验：结构 / 注册通顺 / 依赖字段 / 必要参数 ═══
def check_plan(nodes, edges, meta: dict, params_of=None) -> dict:
    """计划级校验统一在 processing.plan_check。"""
    from processing.plan_check import check_plan as _check
    return _check(nodes, edges, meta, params_of=params_of)

# ═══ 装配：算子名 → {entry, contract}（磁盘 .py 是唯一事实） ═══
def load_registry():
    """按 build() 的节点表把磁盘模块装进内存。
    key：节点用文件名（stem），函数域用函数名；值为 {entry, contract}。"""
    import importlib

    from infra.contracts.registry import build
    from infra.support.run_track import get_logger

    reg, meta = {}, {}
    for node in build()["nodes"]:
        if node.get("domain") == "config":
            continue
        mod = importlib.import_module(node["path"][:-3].replace("/", "."))
        fn = getattr(mod, node["func"], None)
        if fn is None:
            get_logger("processing.workflow").warning(
                "cannot resolve %s in %s", node["func"], node["path"])
            continue
        key = node["name"] if node.get("is_node") else node["func"]
        reg[key] = {"entry": fn, "contract": node.get("contract") or {}}
        meta[key] = node
    return reg, meta


REGISTRY, META = load_registry()


def last_file(nodes) -> str:
    """默认工单名取最后一步的 .py 文件名。"""
    for n in reversed(list(nodes)):
        fid = n.get("type") if isinstance(n, dict) else getattr(n, "type", None)
        m = META.get(fid) or {}
        if m.get("file"):
            return m["file"]
    return "workflow"
