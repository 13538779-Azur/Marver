# -*- coding: utf-8 -*-
"""plan_check.py —— 静态校验（计划级）

role: 静态校验的唯一实现处：跨节点、整张图的检查（结构 / 注册 / emit 冲突 / 依赖 / 必要参数）
not_do: 不判单文件契约（registry 管）、不执行算子、不读盘
surface: check_plan(nodes, edges, meta, params_of)；check_order(plan, meta)
debt: 与 workflow 互相依赖（INIT_FIELDS / build_plan）；检查项编号跳号（1、2、4、5，缺 3）
"""
from __future__ import annotations


def check_plan(nodes, edges, meta: dict, params_of=None) -> dict:
    """meta: {func: registry 节点信息}，含 contract(is_node/emit/depend_on/params)。

    检查项：
      1 结构：空图 / 无起点 / 有环 / emit 冲突
      2 注册通顺：func 在 registry 里、能取到函数对象、且 is_node
      4 上下游依赖：target 的 depend_on 必须由上游 emit 或初始字段提供（忽略 df）
      5 必要参数：contract.params / params_aux 声明的 key 在「组默认 + 工单覆盖」里无值即报错
    """
    from processing.workflow import INIT_FIELDS, build_plan
    problems: list[dict] = []

    def add(level, func, code, msg):
        problems.append({"level": level, "func": func, "code": code, "msg": msg})

    def _emit_keys(contract) -> list:
        """产出列取键名；兼容对象式 {key,label} 与旧的字符串写法。"""
        out = []
        for it in (contract or {}).get("emit") or []:
            if isinstance(it, dict):
                k = it.get("key")
                if isinstance(k, str) and k:
                    out.append(k)
            elif isinstance(it, str):
                out.append(it)
        return out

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
        for col in _emit_keys(m.get("contract")):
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
        return set(_emit_keys((meta.get(f) or {}).get("contract")))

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


def check_order(plan, meta) -> list[str]:
    """执行前的最小校验：order 非空、边在 order 内且不逆序、节点已注册、emit 无冲突。"""
    problems: list[str] = []
    order = plan.get("order") or []
    if not order:
        return ["计划为空：order 没有节点"]

    pos = {f: i for i, f in enumerate(order)}
    for e in plan.get("edges") or []:
        s, t = e.get("source"), e.get("target")
        if s not in pos or t not in pos:
            problems.append(f"边 {s} → {t} 的节点不在 order 内")
        elif pos[s] >= pos[t]:
            problems.append(f"边 {s} → {t} 逆序：拓扑序不合法或成环")

    owners: dict[str, str] = {}
    for f in order:
        m = meta.get(f)
        if not m:
            problems.append(f"未注册：registry 里没有 {f}")
            continue
        for it in (m.get("contract") or {}).get("emit", []) or []:
            col = it.get("key") if isinstance(it, dict) else it
            if not isinstance(col, str) or not col:
                continue
            if col in owners and owners[col] != f:
                problems.append(f"emit 冲突：{col} 同时由 {owners[col]} 与 {f} 产出")
            owners[col] = f
    return problems
