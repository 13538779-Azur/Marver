# -*- coding: utf-8 -*-
"""processing/workflow.py —— 编排：图纸 → 执行计划 / 静态校验

图纸只有两样东西：节点（func）与边（func → func）。
node.id 就是函数名；params 原样透传给算子。

plan：
  order  [func, ...]      拓扑序
  node   {func: params}
  edges  [{source, target}]
"""
from __future__ import annotations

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
    """meta: {func: registry 节点信息}，含 contract(is_node/emit/depend_on/params)。

    检查项：
      1 结构：空图 / 无起点 / 有环 / emit 冲突
      2 注册通顺：func 在 registry 里、能取到函数对象、且 is_node
      4 上下游依赖：target 的 depend_on 必须由上游 emit 或初始字段提供（忽略 df）
      5 必要参数：contract.params / params_aux 声明的 key 在「组默认 + 工单覆盖」里无值即报错
    """
    problems: list[dict] = []

    def add(level, func, code, msg):
        problems.append({"level": level, "func": func, "code": code, "msg": msg})

    try:
        plan = build_plan(nodes, edges)
    except ValueError as e:
        add("error", None, "structure", str(e))
        return {"ok": False, "order": None, "problems": problems}

    order = plan["order"]
    node_map = plan["node"]

    # 2 注册通顺 + emit 冲突
    owners: dict[str, list[str]] = {}
    for f in order:
        m = meta.get(f)
        if not m:
            add("error", f, "registry", f"未注册：registry 里没有 {f}")
            continue
        if not m.get("is_node"):
            add("error", f, "type", f"{f} 不是节点（type={m.get('type')}），不能进图")
        for col in (m.get("contract") or {}).get("emit", []):
            owners.setdefault(col, []).append(f)
    for col, fs in owners.items():
        if len(fs) > 1:
            for f in fs:
                add("error", f, "emit", f"emit 冲突：{col} 同时由 {', '.join(fs)} 产出")

    # 4 上下游依赖
    parents: dict[str, list[str]] = {f: [] for f in order}
    for e in edges:
        parents[e["target"]].append(e["source"])

    def ancestors(f, seen=None):
        seen = set() if seen is None else seen
        for p in parents.get(f, []):
            if p in seen:
                continue
            seen.add(p)
            ancestors(p, seen)
        return seen

    def _emits(f):
        return set(((meta.get(f) or {}).get("contract") or {}).get("emit") or [])

    for f in order:
        need = set(((meta.get(f) or {}).get("contract") or {}).get("depend_on") or [])
        need -= INIT_FIELDS
        ancs = ancestors(f)
        have = set()
        for a in ancs:
            have |= _emits(a)
        missing = sorted(need - have)
        if missing:
            add("error", f, "depend", f"缺少上游产物：{', '.join(missing)}")
    # 5 必要参数：主参数 + 辅助参数，同一套判定
    for f in order:
        c = (meta.get(f) or {}).get("contract") or {}
        base = (params_of(f) if params_of else {}) or {}
        node = node_map.get(f) or {}
        given = {**base, **(node.get("params") or {})}
        aux_given = given.get("aux") or {}

        for code, spec, name, pack in (
            ("params", c.get("params") or {}, "参数", given),
            ("params_aux", c.get("params_aux") or {}, "辅助参数", aux_given),
        ):
            for k, v in spec.items():
                if pack.get(k) is not None:
                    continue
                default = v.get("default") if isinstance(v, dict) else None
                if default is not None:
                    continue
                add("error", f, code, f"{name} {k} 未设值且无默认值")

    ok = not any(p["level"] == "error" for p in problems)
    return {"ok": ok, "order": order, "problems": problems}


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


def _last_file(nodes) -> str:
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
    from infra.support.tools import store_local
    from processing import read_source
    from processing.runner import run

    log = get_logger("processing.workflow")
    try:
        if not nodes and work_plan:
            stored = store_local.load_plan(work_plan) or {}
            payload = stored.get("payload") or stored
            nodes = payload.get("nodes") or []
            edges = payload.get("edges") or []
            plan = payload.get("plan") or build_plan(nodes, edges)
        else:
            plan = build_plan(nodes, edges)

        run_id = gen_run_id()
        saved_plan = store_local.save_plan(
            {"nodes": nodes, "edges": edges, "plan": plan},
            name=(work_plan or "").strip(), last_file=_last_file(nodes), run_id=run_id,
        )
        plan_name = saved_plan["plan_name"]

        if universe == "full_market":
            codes = (read_source.resolve_stock_input("full_market") or {}).get("codes") or []
        elif universe == "group":
            codes = (store_local.load_pool("group") or {}).get("codes") or []
        else:
            codes = [code] if code else []
        if not codes:
            return {"status": "error", "msg": f"没有可运行的标的（universe={universe}）"}

        results = []
        for c in codes:
            try:
                initial_context = {
                    "code": c,
                    "df": read_source.fetch_df(c),
                    "summary": read_source.fetch_summary(c),
                }
                r = run(plan, REGISTRY, initial_context,
                        params_of=read_source.params_of_func,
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
                err = f"{type(e).__name__}: {e}"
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
        snap["params"] = {s["func"]: read_source.params_of_func(s["func"])
                          for s in (snap.get("steps") or [])}
        saved = store_local.save_run_batch(run_id, snap, results)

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
            "codes": codes,
            "failed_codes": failed,
            "context": final_context,
        }
    except Exception as e:
        log.error("run failed", exc_info=True)
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}
