# -*- coding: utf-8 -*-
"""runner.py —— 运行：把执行计划跑一遍

role: 执行器：把 plan 按 order 跑一遍，逐步计时并记 ok / fail
not_do: 不实现建计划（build_plan 归 workflow，本文件只调用）、不校验计划（plan_check）、不落盘（save_run 由调用方）
surface: run(plan, registry, initial_context)；run_dag(nodes, edges, work_plan, universe, code, run_id)
debt: 注释里的 save_run 已迁到 run_request.save_run；_fetch_reads 会按需取数，贴着"二传"的边界；①串行逐票（for c in codes + 逐票 SELECT），未做读表批量化与计算向量化，需改算子契约把 context 从单票 df 变面板；②不响应中止：run_dag 每票、run 每步均无 is_stop_requested 检查点，前端中止只是断连、后端照跑到底（随①一起接）

规则：
1 节点键是 func，不是 slot，也不是前端自增 id
2 算子签名是 (context, params)，context 平铺
3 执行前预检 emit 冲突：同一列被两个算子产出直接报错，不静默覆盖
4 边必须落在 order 内且正向，缺一步就报错
5 入口生成 run_id（YYMMDD_HHMM），每步计时并记录 ok/fail
"""
from __future__ import annotations

from datetime import datetime
from time import perf_counter


def err_text(e: BaseException) -> str:
    """异常转可读文案：缺参数给键名，其他按 类型: 消息。"""
    if isinstance(e, KeyError):
        k = e.args[0] if e.args else ""
        return f"未配置参数：{k}"
    return f"{type(e).__name__}: {e}"

def _clock() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")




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
        # df / summary 已是这两张表的物化结果，无需再查一次
        if table == "User_daily" and context.get("df") is not None:
            continue
        if table == "概要" and context.get("summary"):
            continue
        col = where
        if not col:
            raise ValueError(f"❌ reads 缺少 where 列名：{table}")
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
    # 计划级校验只有一个实现处：processing.plan_check.check_order（在 run_dag 里已判）

    from infra.support.domain import run_request as _rr
    _ctx_code = (initial_context or {}).get("code") or ""

    def _note(idx: int, func: str, st: str, ms, err: str = "") -> None:
        _rr.append_progress(run_id, {"i": idx + 1, "n": len(order), "code": _ctx_code, "func": func,
                                     "status": st, "ms": ms, "error": err})

    _rr.append_progress(run_id, {"i": 0, "n": len(order), "func": "", "status": "start", "ms": 0})
    started_at = _clock()
    _rr.append_progress(run_id, {"stage": "fetch", "text": "查询数据库…"})
    context = dict(initial_context or {})
    context.update(_fetch_reads(order, registry, context))
    trace = []
    failed_at = None
    status = "ok"

    _rr.append_progress(run_id, {"stage": "run", "text": "计算中…"})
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
                          "error": err_text(e)})
            _note(len(trace) - 1, f, "fail", ms, err_text(e))
            failed_at = f
            status = "fail"
            break
        ms = round((perf_counter() - t0) * 1000, 1)
        context.update(out)
        trace.append({"func": f, "output": out, "emit": sorted(out.keys()),
                      "status": "ok", "ms": ms})
        _note(len(trace) - 1, f, "ok", ms)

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


def run_dag(nodes, edges, work_plan="", universe="single", code="", run_id=""):
    """图纸 → 计划 → 逐票执行 → 落盘，返回结果 dict（序列化交给调用方）。"""
    from infra.support.run_id import gen_run_id
    from infra.support.run_track import get_logger
    from infra.support.domain import plan_request
    from infra.support.domain import pool_request
    from infra.support.domain import run_request
    from infra.support.domain import table_request
    from processing import stock_input
    from processing.runner import run

    from processing import workflow as _wf

    log = get_logger("processing.workflow")
    try:
        if not nodes and work_plan:
            stored = plan_request.load_plan(work_plan) or {}
            payload = stored.get("payload") or stored
            nodes = payload.get("nodes") or []
            edges = payload.get("edges") or []
            plan = payload.get("plan") or _wf.build_plan(nodes, edges)
        else:
            plan = _wf.build_plan(nodes, edges)

        from processing.plan_check import check_order
        _bad = check_order(plan, _wf.META)
        if _bad:
            return {"status": "error", "msg": "；".join(_bad)}

        run_id = run_id or gen_run_id()
        saved_plan = plan_request.save_plan(
            {"nodes": nodes, "edges": edges, "plan": plan},
            name=(work_plan or "").strip(), last_file=_wf.last_file(nodes), run_id=run_id,
        )
        plan_name = saved_plan["plan_name"]

        if universe == "full_market":
            codes = (stock_input.resolve_stock_input("full_market") or {}).get("codes") or []
        elif universe == "group":
            codes = (pool_request.load_pool("group") or {}).get("codes") or []
        else:
            codes = [code] if code else []
        if not codes:
            return {"status": "error", "msg": f"没有可运行的标的（universe={universe}）"}

        results = []
        run_request.append_progress(
            run_id, {"i": 0, "n": len(codes), "func": "", "status": "start", "ms": 0}, reset=True)

        CHUNK = 200
        dfs, sums = {}, {}
        _params = {f: table_request.params_of_func(f) for f in (plan.get("order") or [])}
        params_of = lambda f: _params.get(f, {})

        for ci, c in enumerate(codes, 1):
            run_request.append_progress(
                run_id, {"ci": ci, "cn": len(codes), "code": c, "stage": "stock",
                         "text": f"[{ci}/{len(codes)}] {c} 取数中…"})
            try:
                if (ci - 1) % CHUNK == 0:
                    chunk = codes[ci - 1: ci - 1 + CHUNK]
                    dfs = table_request.fetch_dfs(chunk)
                    sums = table_request.fetch_summaries(chunk)
                df = dfs.get(c)
                if df is None:
                    raise ValueError(f"❌ User_daily 无 {c} 的数据")
                initial_context = {"code": c, "df": df, "summary": sums.get(c) or {}}
                r = run(plan, _wf.REGISTRY, initial_context,
                        params_of=params_of,
                        run_id=run_id, plan_name=plan_name, meta=_wf.META)
                for t in r["trace"]:
                    fn = t.get("func") or ""
                    t["operator"] = str(((_wf.META.get(fn) or {}).get("file") or fn)).replace(".py", "")
                results.append({
                    "code": c, "status": r["status"], "trace": r["trace"],
                    "failed_node": r.get("failed_at"), "context": r["context"],
                    "snapshot": r.get("snapshot") or {}, "error": None,
                })
            except Exception as e:
                err = err_text(e)
                results.append({
                    "code": c, "status": "error", "failed_node": "fetch",
                    "trace": [{"func": "", "operator": "fetch", "status": "failed",
                               "ms": 0, "emit": [], "error": err}],
                    "context": {}, "snapshot": {}, "error": err,
                })
                log.warning("%s 失败：%s", c, err)

        snap = dict(results[0].get("snapshot") or {})
        snap["universe"] = universe
        snap["codes"] = codes
        steps = snap.get("steps") or []
        own = {s["func"]: table_request.params_of_func(s["func"]) for s in steps}
        # 声明了 params_from 的算子：直接沿用来源算子的参数，不读自己那份
        for s in steps:
            c = (_wf.META.get(s["func"]) or {}).get("contract") or {}
            src = c.get("params_from") or ""
            if src and src in own:
                own[s["func"]] = dict(own[src])
        snap["params"] = own
        saved = run_request.save_run_batch(run_id, snap, results)

        ok_results = [x for x in results if x.get("status") == "ok"] or results
        final_context = ok_results[0]["context"]
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"

        failed = saved.get("failed_codes") or []
        return {
            "status": "ok" if not failed else "error",
            "msg": (f"{len(codes) - len(failed)}/{len(codes)} 只成功" if failed
                    else f"{len(codes)} 只全部成功"),
            "run_id": run_id,
            "run_stamp": saved.get("run_stamp"),
            "work_plan": plan_name,
            "work_plan_stamp": saved_plan.get("work_plan_stamp"),
            "plan_name": plan_name,
            "run_dir": saved["run_dir"],
            "files": [f.split("/")[-1] for f in saved["files"]],
            "failed_at": saved.get("failed_node"),
            "trace": ok_results[0]["trace"],
        "traces": [{"code": x.get("code"), "status": x.get("status"),
                    "trace": x.get("trace") or [], "error": x.get("error")}
                   for x in results],
            "codes": codes,
            "failed_codes": failed,
            "context": final_context,
        }
    except Exception as e:
        log.error("run failed", exc_info=True)
        return {"status": "error", "msg": err_text(e)}
