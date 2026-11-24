# -*- coding: utf-8 -*-
"""infra/support/runner.py —— 运行：把执行计划跑一遍

输入 plan（processing/workflow.py 的 build_plan 产出）
输入 registry {func: 函数对象}
输入 initial_context，如 {"df": ...}

规则：
  1 节点键是 func，不是 slot，也不是前端自增 id
  2 算子签名是 (context, params)，context 平铺——与现有算子一致
  3 执行前预检 emit 冲突：同一列被两个算子产出直接报错，不静默覆盖
  4 边必须落在 order 内且正向，缺一步就报错
"""
from __future__ import annotations


def run(plan: dict, registry: dict, initial_context: dict | None = None, params_of=None) -> dict:
    order = plan.get("order") or []
    node_params = plan.get("node") or {}
    edges = plan.get("edges") or []
    if not order:
        raise ValueError("❌ plan 为空：order 没有节点")

    pos = {f: i for i, f in enumerate(order)}
    for e in edges:
        s, t = e.get("source"), e.get("target")
        if s not in pos or t not in pos:
            raise ValueError(f"❌ 边 {s} → {t} 的节点不在 order 内")
        if pos[s] >= pos[t]:
            raise ValueError(f"❌ 边 {s} → {t} 逆序：拓扑序不合法或成环")

    owner = {}
    for f in order:
        fn = registry.get(f)
        if fn is None:
            raise ValueError(f"❌ 未注册的函数: {f}")
        for col in (getattr(fn, "__contract__", {}) or {}).get("emit", []):
            if col in owner and owner[col] != f:
                raise ValueError(f"❌ emit 冲突: {col} 同时由 {owner[col]} 与 {f} 产出")
            owner[col] = f

    context = dict(initial_context or {})
    trace = []
    for f in order:
        base = params_of(f) if params_of else {}
        merged = {**base, **(node_params.get(f) or {})}
        out = registry[f](context, merged) or {}
        context.update(out)
        trace.append({"func": f, "output": out, "emit": owner_emit(f, out)})

    return {"context": context, "trace": trace}


def owner_emit(func: str, out: dict) -> list:
    return sorted(k for k in out if k != "find_d0_stats") if False else sorted(out.keys())
