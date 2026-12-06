# -*- coding: utf-8 -*-
"""registry.py —— 算法契约装配

role: 算法契约装配：扫 algorithm/ 源码，组装 nodes（算子事实）与 problems（契约违规）
not_do: 不判文件四段（file_check）、不组装树（split_join）、不做 HTTP
surface: scan(files)；build()；常量与进程内 slot 缓存
debt: build() 里仍带 recorder.record 副作用与自写 registry.json；slot 缓存要重启后端才刷新
"""
from __future__ import annotations

import ast
import json
import os
from pathlib import Path

from infra.core.paths import REGISTRY_FILE
from infra.support.tools.scan_local import scan_local
from infra.contracts.schema.schema_calculator import check, CONFIG_TYPES
from infra.contracts.schema.schema_operator import NODE_TYPE
from infra.contracts import recorder

ROOT = Path(__file__).resolve().parents[2]
PREFIX = "algorithm/"
OUTPUT = Path(REGISTRY_FILE)


# ── 读事实：AST，不 import、不执行 ────────────────────────
def _literal(node):
    """纯字面量才算契约；出现变量 / f-string / 表达式一律不认"""
    try:
        return ast.literal_eval(node), True
    except Exception:
        return None, False


def _target(stmt):
    if isinstance(stmt, ast.Assign) and len(stmt.targets) == 1:
        return stmt.targets[0]
    if isinstance(stmt, ast.AnnAssign):
        return stmt.target
    return None


def _facts(module):
    """一个函数一份契约：找 def X，找绑在它身上的 X.__contract__ = {...}

    返回 (pairs, decorators, imports, problems)
      pairs = [(函数名, 该函数那份契约 或 None)]，顺序 = 文件里 def 的顺序
    """
    order, decorators, imports, problems = [], [], [], []
    module_contract = None
    funcs, bound = set(), {}

    for stmt in module.body:
        if isinstance(stmt, (ast.FunctionDef, ast.AsyncFunctionDef)):
            funcs.add(stmt.name)
            order.append(stmt.name)
            for d in stmt.decorator_list:
                decorators.append((stmt.name, ast.unparse(d)))
            continue

        if isinstance(stmt, (ast.Import, ast.ImportFrom)):
            if isinstance(stmt, ast.ImportFrom):
                base = stmt.module or ""
                imports.append(base)
                if base:
                    imports += [f"{base}.{a.name}" for a in stmt.names]
            else:
                imports += [a.name for a in stmt.names]
            continue

        target = _target(stmt)
        if isinstance(target, ast.Name) and target.id == "CONTRACT":
            if module_contract is not None:
                problems.append("CONTRACT: 模块级契约只能有一份")
                continue
            if stmt.value is None:
                problems.append("CONTRACT: 没有值")
                continue
            val, ok = _literal(stmt.value)
            if not ok:
                problems.append("CONTRACT: 不是纯字面量（出现变量/f-string/表达式）")
                continue
            module_contract = val
            continue
        if isinstance(target, ast.Name) and target.id == "__contract__":
            problems.append("旧写法：模块级 __contract__ 不再接受，请写成 CONTRACT = {...}")
            continue
        if not (isinstance(target, ast.Attribute) and target.attr == "__contract__"
                and isinstance(target.value, ast.Name)):
            continue

        name = target.value.id
        if name not in funcs:
            problems.append(f"悬空契约：{name} 在文件里没有这个函数")
            continue
        if name in bound:
            problems.append(f"{name}: 有 2 份契约（一个函数只能一份）")
            continue
        if stmt.value is None:
            problems.append(f"{name}: __contract__ 没有值")
            continue
        val, ok = _literal(stmt.value)
        if not ok:
            problems.append(f"{name}: __contract__ 不是纯字面量（出现变量/f-string/表达式）")
            continue
        bound[name] = val

    pairs = [(f, bound.get(f)) for f in order]
    return pairs, decorators, imports, problems, module_contract


def read_file(path: Path):
    """返回 (pairs, decorators, imports, 问题清单)"""
    try:
        src = path.read_text(encoding="utf-8")
        module = ast.parse(src, filename=str(path))
    except SyntaxError as e:
        return [], [], [], [f"语法错误：第 {e.lineno} 行 {e.msg}"], None
    return _facts(module)


# ── 装配 ──────────────────────────────────────────────
def algorithm_files(files=None) -> list:
    """algorithm/ 下可注册的 .py：唯一筛选口径，scan 与 check_dup 都走这里"""
    out = []
    for item in (files if files is not None else scan_local()["files"]):
        rel = item["path"]
        if not rel.startswith(PREFIX) or not rel.endswith(".py"):
            continue
        stem = rel.rsplit("/", 1)[-1]
        if stem == "__init__.py" or stem.startswith("_"):
            continue
        out.append(rel)
    return out


def _problem(rel: str, code: str, msg: str) -> dict:
    """契约问题的统一形状：与 file_check、前端同一副字段。"""
    return {"path": rel, "line": 0, "code": code, "level": "error", "msg": msg}


def scan(files=None):
    """返回 (nodes, problems)：nodes 每条 = 一个注册成功的函数"""
    nodes, problems = [], []
    for rel in algorithm_files(files):
        stem = rel.rsplit("/", 1)[-1]
        rel_algo = rel[len(PREFIX):]
        parts = rel_algo.split("/")
        pairs, decos, imps, local, mod_contract = read_file(ROOT / rel)

        if not pairs:
            if local:
                problems += [_problem(rel, "contract-invalid", p) for p in local]
            else:
                problems.append(_problem(rel, "no-function", "没有顶层函数"))
            continue

        names = [f for f, _ in pairs]
        if parts[0] == NODE_TYPE:
            if mod_contract is None:
                problems.append(_problem(rel, "node-contract-missing", "节点文件缺少模块级契约 CONTRACT = {...}"))
                continue
            if "_run" not in names:
                problems.append(_problem(rel, "node-entry-missing", "节点文件缺少入口函数 _run"))
                continue
            pairs = [("_run", mod_contract)]
        local = local + check(rel_algo, pairs, names, decos, imps)
        if local:
            problems += [_problem(rel, "contract-invalid", p) for p in local]
            continue

        for func, contract in pairs:
            nodes.append({
                "path": rel,
                "type": parts[0],
                "group": parts[1] if len(parts) == 3 else None,
                "file": stem,
                "name": stem[:-3] if stem.endswith(".py") else stem,
                "func": func,
                "domain": "config" if parts[0] in CONFIG_TYPES else "calc",
                "slot": "" if parts[0] in CONFIG_TYPES else (contract.get("slot") or ""),
                "is_node": parts[0] == "operators",
                "contract": contract,
            })

    return nodes, problems


def check_depend_on(nodes) -> list:
    """depend_on 每一列必须是全量 emit 并集里的列名；只判节点，calc 口径另议"""
    pool = set()
    for n in nodes:
        for e in ((n.get("contract") or {}).get("emit") or []):
            if isinstance(e, dict):
                if isinstance(e.get("key"), str):
                    pool.add(e["key"])
            elif isinstance(e, str):
                pool.add(e)
    out = []
    for n in nodes:
        if not n.get("is_node"):
            continue
        dep = (n.get("contract") or {}).get("depend_on") or []
        if not isinstance(dep, list):
            continue
        for d in dep:
            if isinstance(d, str) and d not in pool:
                out.append(_problem(n["path"], "depend-on-missing",
                                    f"depend_on 里的 {d} 不在任何 emit 里"))
    return out


def build():
    scanned = scan_local()
    nodes, problems = scan(scanned["files"])
    problems += check_depend_on(nodes)
    recorder.record(nodes)  # 命名台账：快照覆盖，失败直接抛
    return {
        "root": "algorithm",
        "file_count": len({n["path"] for n in nodes}),
        "func_count": len(nodes),
        "node_count": sum(1 for n in nodes if n["is_node"]),
        "slot_count": sum(1 for n in nodes if n["slot"]),
        "problems": problems,
        "nodes": nodes,
        "generated_at": scanned["generated_at"],
    }


def write(obj):
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_name(OUTPUT.name + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, OUTPUT)
    return OUTPUT


if __name__ == "__main__":
    obj = build()
    print(f"✓ {obj['generated_at']}  files={obj['file_count']} "
          f"funcs={obj['func_count']} nodes={obj['node_count']} "
          f"slots={obj['slot_count']}")
    if obj["problems"]:
        print(f"! {len(obj['problems'])} 处问题（已进 problems，不进树）：")
        for p in obj["problems"]:
            print("  -", p)
    write(obj)
    print(f"  → {OUTPUT}")
