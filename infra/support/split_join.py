# -*- coding: utf-8 -*-
"""split_join.py —— 采集结果的拆分与装配

role: 读 overview → 按路径拆两路 → 分发校验 → 组装挂树并落快照（判不过不摘，只打标）
not_do: 不遍历磁盘（scan_local）、不解析规则（schema_*）、不直接写文件（asset_request）
surface: read_overview / classify / run_checks / assemble
debt: 未见
"""
from __future__ import annotations

from infra.contracts import file_check, registry
from infra.support.domain import asset_request as store
from infra.core.scan_local import scan_local

REG_ROOTS = ("algorithm/calculators/", "algorithm/operators/")
UI_ROOT = "frontend/"


def read_overview(refresh: bool = False) -> dict:
    """读 overview.json；refresh=True 才重扫并落盘（log 第一拍）。"""
    if refresh:
        scanned = scan_local()
        overview = {
            "generated_at": scanned.get("generated_at"),
            "root": scanned.get("root"),
            "tree": scanned.get("tree") or {},
            "files": scanned.get("files") or [],
        }
        store.save_overview(overview)
        store.append_scan_log(len(overview["files"]), None)
        return overview
    return store.load_overview() or {}


def classify(overview: dict) -> dict:
    """只按路径分三口：contract（calculators、operators 下的 .py）/ frontend / file（其余 .py）。"""
    contract, frontend, file = [], [], []
    for f in overview.get("files") or []:
        p = f.get("path") or ""
        if p.endswith(".py") and p.startswith(REG_ROOTS):
            contract.append(f)
        elif p.startswith(UI_ROOT):
            frontend.append(f)
        else:
            file.append(f)
    return {"contract": contract, "frontend": frontend, "file": file}


def _frontend_problems() -> list:
    """把 viteCheck 快照里 {path,line,rule,zh} 换成统一问题形状。"""
    snap = store.load_frontend_problem() or {}
    out = []
    for kind in ("vite", "rules"):
        for x in snap.get(kind) or []:
            out.append({
                "path": x.get("path") or "",
                "line": x.get("line") or 0,
                "code": x.get("rule") or "",
                "level": "error",
                "msg": x.get("zh") or "",
            })
    return out


def run_checks(routes: dict) -> dict:
    """contract 走 registry；frontend 读快照；file 走 file_check。"""
    nodes, problems = registry.scan(routes.get("contract") or [])
    fc = file_check.check(routes.get("file") or [])
    return {
        "nodes": nodes,
        "problems": problems,
        "frontend": _frontend_problems(),
        "file": fc.get("problems") or [],
        "docs": fc.get("docs") or {},
    }


ORDER = {"ok": 0, "warn": 1, "fail": 2}


def _status(items) -> str:
    levels = {x.get("level") for x in (items or [])}
    if "error" in levels:
        return "fail"
    if "warn" in levels:
        return "warn"
    return "ok"


def _collect(problems: list, frontend: list, file_problems: list) -> dict:
    """三源问题合成 {path: [{line,code,level,msg,kind}]}；kind 由来源定。"""
    per: dict = {}
    for p in problems:
        if isinstance(p, dict):
            item = dict(p)
        else:
            path, sep, msg = str(p).partition(": ")
            item = {"path": path if sep and path.endswith(".py") else "",
                    "line": 0, "code": "", "level": "error",
                    "msg": msg if sep else str(p)}
        item["kind"] = "contract"
        per.setdefault(item.get("path") or "", []).append(item)
    for x in frontend:
        item = dict(x)
        item["kind"] = "frontend"
        per.setdefault(item.get("path") or "", []).append(item)
    for x in file_problems:
        item = dict(x)
        item["kind"] = "debt" if item.get("code") == "doc-debt-open" else "duty"
        per.setdefault(item.get("path") or "", []).append(item)
    return per


TREE_HIDE = {
    "frontend/index.html",
    "frontend/tsconfig.tsbuildinfo",
}


def _hide(node: dict) -> None:
    """纯展示口径：按相对路径剔除不进架构树的节点，不动 scan_local 的 IGNORE"""
    kids = node.get("children")
    if not kids:
        return
    node["children"] = [k for k in kids if k.get("path") not in TREE_HIDE]
    for k in node["children"]:
        _hide(k)


def assemble(overview: dict, result: dict) -> dict:
    """骨架 + 函数节点 + problems → 快照；唯一落盘点（architect.json + log 第二拍）。"""
    tree = overview.get("tree") or {}
    _hide(tree)
    nodes = result.get("nodes") or []
    problems = result.get("problems") or []
    frontend = result.get("frontend") or []
    file_problems = result.get("file") or []
    docs = result.get("docs") or {}
    per = _collect(problems, frontend, file_problems)

    index = {}

    def walk(node):
        p = node.get("path")
        if p:
            index[p] = node
        for c in node.get("children") or []:
            walk(c)

    walk(tree)

    for n in nodes:
        fnode = index.get(n.get("path"))
        if fnode is None:
            continue
        fnode.setdefault("children", []).append({
            "name": n.get("func"),
            "type": "function",
            "path": f'{n.get("path")}#{n.get("func")}',
            "slot": n.get("slot", ""),
            "is_node": n.get("is_node", False),
            "contract": n.get("contract"),
            "status": "ok",
        })

    for path, items in per.items():
        fnode = index.get(path)
        if fnode is None:
            continue
        fnode["problems"] = items
        fnode["status"] = _status(items)

    for path, four in docs.items():
        fnode = index.get(path)
        if fnode is None:
            continue
        for k in ("role", "not_do", "surface", "debt"):
            if four.get(k):
                fnode[k] = four[k]

    def paint(node):
        for c in node.get("children") or []:
            paint(c)
        if node.get("type") == "function":
            node.setdefault("status", "ok")
        elif node.get("type") == "file":
            worst = ORDER.get(node.get("status") or "ok", 0)
            for c in node.get("children") or []:
                worst = max(worst, ORDER.get(c.get("status") or "ok", 0))
            node["status"] = ["ok", "warn", "fail"][worst]

    paint(tree)

    def _topic(label, items):
        """一类问题的汇总支：名字带条数，一条一句（path:line msg），只做入口不摘节点。"""
        kids = []
        for it in items:
            if isinstance(it, str):
                kids.append({"name": it, "type": "problem_item", "level": "error"})
                continue
            loc = it.get("path") or ""
            line = it.get("line") or 0
            head = f"{loc}:{line} " if loc and line else (f"{loc} " if loc else "")
            kids.append({
                "name": head + (it.get("msg") or ""),
                "type": "problem_item",
                "level": it.get("level") or "warn",
            })
        return {"name": f"{label} {len(kids)}", "type": "problem_group", "children": kids}

    debt = [p for p in file_problems if p.get("code") == "doc-debt-open"]
    duty = [p for p in file_problems if p.get("code") != "doc-debt-open"]
    tree["children"] = [
        _topic("契约问题", problems),
        _topic("职责问题", duty),
        _topic("技术债", debt),
        _topic("前端问题", frontend),
    ] + (tree.get("children") or [])

    files = len(overview.get("files") or [])
    snapshot = {
        "generated_at": overview.get("generated_at"),
        "summary": {
            "files": files,
            "functions": len(nodes),
            "errors": sum(1 for x in list(problems) + list(frontend) + list(file_problems)
                             if x.get("level") in ("error", "warn")),
        },
        "tree": tree,
    }
    store.save_architect(snapshot)
    store.rewrite_scan_log(files, sum(1 for x in list(problems) + list(frontend) + list(file_problems)
                                        if x.get("level") in ("error", "warn")))
    return snapshot
