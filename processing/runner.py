# -*- coding: utf-8 -*-
"""processing/runner.py —— 运行：把执行计划跑一遍

输入 plan（processing/workflow.py 的 build_plan 产出）
输入 registry {func: 函数对象}
输入 initial_context，如 {"code": "000002", "df": ...}

规则：
  1 节点键是 func，不是 slot，也不是前端自增 id
  2 算子签名是 (context, params)，context 平铺
  3 执行前预检 emit 冲突：同一列被两个算子产出直接报错，不静默覆盖
  4 边必须落在 order 内且正向，缺一步就报错
  5 入口生成 run_id（YYMMDD_HHMM），每步计时并记录 ok/fail；
    落盘由调用方通过 store_local.save_run 完成，runner 不碰存储
"""
from __future__ import annotations

from datetime import datetime
from time import perf_counter


def _clock() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


_WHERE_COL = {"code": "pcode"}   # 声明里的 where → 表上真实列名（唯一一处翻译）


def _contract_of(rec) -> dict:
    """记录形态 {entry, contract}；也兼容直接把函数传进来的旧调用。"""
    if callable(rec):
        return getattr(rec, "__contract__", {}) or {}
    return (rec or {}).get("contract") or {}


def _entry_of(rec):
    """记录的入口函数：模块级契约下恒为 _run。"""
    return rec if callable(rec) else (rec or {}).get("entry")


def _reads_of(rec) -> list:
    return _contract_of(rec).get("reads") or []


def _collect_reads(order, registry) -> list[dict]:
    """整张计划的数据需求：按 (table, cols, where) 去重，保序。"""
    seen, out = set(), []
    for f in order:
        for r in _reads_of(registry.get(f)):
            if not isinstance(r, dict):
                raise ValueError(f"❌ {f}: reads 项必须是 dict")
            table = r.get("table")
            cols = list(r.get("cols") or [])
            where = r.get("where") or ""
            key = (table, tuple(cols), where)
            if key in seen:
                continue
            seen.add(key)
            out.append({"table": table, "cols": cols, "where": where})
    return out


def _fetch_reads(order, registry, context) -> dict:
    """按 reads 声明读表，键名 <table>.<col>。只支持 where=code 的单行。"""
    needs = _collect_reads(order, registry)
    if not needs:
        return {}
    from infra.core import db  # 延迟导入：runner 其余部分不碰数据库

    code = context.get("code")
    got = {}
    for r in needs:
        table, cols, where = r["table"], r["cols"], r["where"]
        col = _WHERE_COL.get(where)
        if not col:
            raise ValueError(f"❌ reads 暂时只支持 where=code，收到：{table}.{where}")
        if code is None:
            raise ValueError(f"❌ 缺少 code，无法读表 {table}")
        sql = "SELECT %s FROM `%s` WHERE `%s` = %%s LIMIT 1" % (
            ", ".join("`%s`" % c for c in cols), table, col)
        rows = db.query(sql, (code,))
        if not rows:
            raise ValueError(f"❌ {table} 没有该票的行：{code}")
        row = rows[0]
        for c in cols:
            if c not in row:
                raise ValueError(f"❌ {table} 没有列 {c}：{code}")
            got[f"{table}.{c}"] = row[c]
    return got


def run(plan: dict, registry: dict, initial_context: dict | None = None,
        params_of=None, run_id: str | None = None,
        plan_name: str | None = None, meta: dict | None = None) -> dict:
    """meta: {func: {file, display_name}}，仅用于 snapshot 记录，可缺省。"""
    from infra.support.run_id import gen_run_id
    run_id = run_id or gen_run_id()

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
        for col in _contract_of(fn).get("emit", []):
            if col in owner and owner[col] != f:
                raise ValueError(f"❌ emit 冲突: {col} 同时由 {owner[col]} 与 {f} 产出")
            owner[col] = f

    started_at = _clock()
    context = dict(initial_context or {})
    context.update(_fetch_reads(order, registry, context))
    trace = []
    failed_at = None
    status = "ok"

    for f in order:
        base = params_of(f) if params_of else {}
        merged = {**base, **(node_params.get(f) or {})}
        aux_keys = _contract_of(registry[f]).get("params_aux") or {}
        aux_out = _contract_of(registry[f]).get("emit_aux") or {}
        if aux_keys:
            merged["aux"] = {k: merged[k] for k in aux_keys if k in merged}
        t0 = perf_counter()
        try:
            out = _entry_of(registry[f])(context, merged) or {}
            if aux_out:
                moved = {k: out.pop(k) for k in list(out) if k in aux_out}
                if moved:
                    out["aux"] = {**(out.get("aux") or {}), **moved}
        except Exception as e:
            ms = round((perf_counter() - t0) * 1000, 1)
            trace.append({"func": f, "output": {}, "emit": [],
                          "status": "fail", "ms": ms,
                          "error": f"{type(e).__name__}: {e}"})
            failed_at = f
            status = "fail"
            break
        ms = round((perf_counter() - t0) * 1000, 1)
        context.update(out)
        trace.append({"func": f, "output": out, "emit": sorted(out.keys()),
                      "status": "ok", "ms": ms})

    steps = [{k: t[k] for k in ("func", "status", "ms", "emit") if k in t} for t in trace]

    snapshot = {
        "run_id": run_id,
        "plan_name": plan_name,
        "started_at": started_at,
        "finished_at": _clock(),
        "status": status,
        "failed_at": failed_at,
        "nodes": [{"func": f,
                   "file": (meta or {}).get(f, {}).get("file"),
                   "display_name": (meta or {}).get(f, {}).get("display_name")}
                  for f in order],
        "codes": [context.get("code")] if context.get("code") else [],
        "steps": steps,
    }

    return {"status": status, "run_id": run_id, "context": context,
            "trace": trace, "snapshot": snapshot, "failed_at": failed_at}
