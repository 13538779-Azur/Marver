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


def run_dag(nodes, edges, work_plan="", universe="single", code=""):
    """图纸 → 计划 → 逐票执行 → 落盘，返回结果 dict（序列化交给调用方）。"""
    from infra.support.run_id import gen_run_id
    from infra.support.run_track import get_logger
    from infra.support.domain import plan_request
    from infra.support.domain import pool_request
    from infra.support.domain import run_request
    from infra.support.domain import table_request
    from processing import stock_input
    from processing.runner import run

    log = get_logger("processing.workflow")
    try:
        if not nodes and work_plan:
            stored = plan_request.load_plan(work_plan) or {}
            payload = stored.get("payload") or stored
            nodes = payload.get("nodes") or []
            edges = payload.get("edges") or []
            plan = payload.get("plan") or build_plan(nodes, edges)
        else:
            plan = build_plan(nodes, edges)

        from processing.plan_check import check_order
        _bad = check_order(plan, META)
        if _bad:
            return {"status": "error", "msg": "；".join(_bad)}

        run_id = gen_run_id()
        saved_plan = plan_request.save_plan(
            {"nodes": nodes, "edges": edges, "plan": plan},
            name=(work_plan or "").strip(), last_file=last_file(nodes), run_id=run_id,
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
        for c in codes:
            try:
                initial_context = {
                    "code": c,
                    "df": table_request.fetch_df(c),
                    "summary": table_request.fetch_summary(c),
                }
                r = run(plan, REGISTRY, initial_context,
                        params_of=table_request.params_of_func,
                        run_id=run_id, plan_name=plan_name, meta=META)
                for t in r["trace"]:
                    fn = t.get("func") or ""
                    t["operator"] = str(((META.get(fn) or {}).get("file") or fn)).replace(".py", "")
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
            c = (META.get(s["func"]) or {}).get("contract") or {}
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
