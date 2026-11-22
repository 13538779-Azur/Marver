# -*- coding: utf-8 -*-
"""registry.py —— 契约装配器（流程层）

链：scan_local（唯一遍历器）→ 读 AST 事实 → schema_algorithm.check（唯一立法）→ 装配

本文件只做流程：
  1 挑出 algorithm/ 下的 .py（跳过 _ 开头与 __init__.py）
  2 AST 读两份事实：真实顶层函数名清单、模块级 __contract__ 字面量
  3 交给 schema 判，判过才装配；判不过进 problems，不进树
  4 派生 type / group / file / is_node（slot 有值＝算子节点）
不判：hash / drift / status / diff（观察期，由 store_schema 在抬 active 时才用）
"""
from __future__ import annotations

import ast
import json
import os
from pathlib import Path

from infra.contracts.tools.scan_local import scan_local
from infra.contracts.schema.schema_algorithm import check

ROOT = Path(__file__).resolve().parents[2]
PREFIX = "algorithm/"
OUTPUT = ROOT / "data" / "rebuild" / "registry.json"


# ── 读事实：AST，不 import、不执行 ────────────────────────
def _module_contract(module):
    """模块级 __contract__：返回 (found, value)"""
    for stmt in module.body:
        targets, value = (), None
        if isinstance(stmt, ast.Assign):
            targets, value = stmt.targets, stmt.value
        elif isinstance(stmt, ast.AnnAssign):
            targets, value = (stmt.target,), stmt.value
        for t in targets:
            if isinstance(t, ast.Name) and t.id == "__contract__":
                if value is None:
                    return True, None
                try:
                    return True, ast.literal_eval(value)
                except Exception:
                    return True, None
    return False, None


def _func_names(module) -> list:
    return [n.name for n in module.body
            if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))]


def read_file(path: Path):
    """返回 (契约对象, 顶层函数名清单, 问题清单)"""
    try:
        src = path.read_text(encoding="utf-8")
        module = ast.parse(src, filename=str(path))
    except SyntaxError as e:
        return None, [], [f"语法错误：第 {e.lineno} 行 {e.msg}"]

    names = _func_names(module)
    found, obj = _module_contract(module)
    if not found:
        return None, names, ["未找到模块级 __contract__"]
    if obj is None:
        return None, names, ["__contract__ 不是纯字面量（出现变量/f-string/表达式）"]
    return obj, names, []


# ── 装配 ──────────────────────────────────────────────
def scan(files=None):
    nodes, problems = [], []
    if files is None:
        files = scan_local()["files"]

    for item in files:
        rel = item["path"]
        if not rel.startswith(PREFIX) or not rel.endswith(".py"):
            continue
        stem = rel.rsplit("/", 1)[-1]
        if stem == "__init__.py" or stem.startswith("_"):
            continue

        rel_algo = rel[len(PREFIX):]
        obj, names, local = read_file(ROOT / rel)
        if obj is None:
            problems += [f"{rel}: {p}" for p in local]
            continue

        local = local + check(rel_algo, obj, names)
        if local:
            problems += [f"{rel}: {p}" for p in local]
            continue

        parts = rel_algo.split("/")
        for func, contract in obj.items():
            nodes.append({
                "path": rel,
                "type": parts[0],
                "group": parts[1] if len(parts) == 3 else None,
                "file": stem,
                "func": func,
                "slot": contract["slot"],
                "is_node": bool(contract["slot"]),
                "contract": contract,
            })

    return nodes, problems


def build():
    scanned = scan_local()
    nodes, problems = scan(scanned["files"])
    return {
        "root": "algorithm",
        "file_count": len({n["path"] for n in nodes}),
        "func_count": len(nodes),
        "node_count": sum(1 for n in nodes if n["is_node"]),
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
          f"funcs={obj['func_count']} nodes={obj['node_count']}")
    if obj["problems"]:
        print(f"! {len(obj['problems'])} 处问题（已进 problems，不进树）：")
        for p in obj["problems"]:
            print("  -", p)
    write(obj)
    print(f"  → {OUTPUT}")
