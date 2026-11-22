# -*- coding: utf-8 -*-
"""registry.py —— 契约节点装配器

事实源：algorithm/ 下 .py 里的 __contract__ 字面量
遍历：infra.contracts.tools.scan_local（唯一遍历器，不自建 walk）
产物：data/rebuild/registry.json（可删、可重建）

不做：import 模块 / 执行装饰器 / 连库 / 询问 / 改文件
"""
from __future__ import annotations

import ast
import json
import os
from pathlib import Path

from infra.contracts.tools.scan_local import scan_local

ROOT = Path(__file__).resolve().parents[2]
SCAN_PREFIX = "algorithm/"
OUTPUT = ROOT / "data" / "rebuild" / "registry.json"


# ── 读契约：AST 字面量，不 import ────────────────────────
def _literal(node):
    try:
        return ast.literal_eval(node)
    except Exception:
        return None


def _contract_of(func_node):
    for stmt in func_node.body:
        targets, value = (), None
        if isinstance(stmt, ast.Assign):
            targets, value = stmt.targets, stmt.value
        elif isinstance(stmt, ast.AnnAssign):
            targets, value = (stmt.target,), stmt.value
        for t in targets:
            if isinstance(t, ast.Name) and t.id == "__contract__":
                val = _literal(value) if value is not None else None
                return True, (val if isinstance(val, dict) else None)
    return False, None


def _read_file(path: Path):
    src = path.read_text(encoding="utf-8")
    module = ast.parse(src, filename=str(path))
    for node in module.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            found, contract = _contract_of(node)
            if not found:
                continue
            if contract is None:
                return node.name, None, "__contract__ 不是纯字面量 dict"
            return node.name, contract, None
    return None, None, "未找到 __contract__（或不在顶层函数内）"


# ── 装配 ──────────────────────────────────────────────
def scan(files=None):
    nodes, problems = [], []
    if files is None:
        files = scan_local()["files"]
    for item in files:
        rel_all = item["path"]
        if not rel_all.startswith(SCAN_PREFIX) or not rel_all.endswith(".py"):
            continue
        name = rel_all.rsplit("/", 1)[-1]
        if name == "__init__.py" or name.startswith("_"):
            continue
        rel = rel_all[len(SCAN_PREFIX):].split("/")
        if len(rel) < 2 or len(rel) > 3:
            problems.append(f"{rel_all}: 层级不合法（应为 type/<group>/<file>.py）")
            continue
        func, contract, problem = _read_file(ROOT / rel_all)
        if problem:
            problems.append(f"{rel_all}: {problem}")
            continue
        nodes.append({
            "path": rel_all,
            "type": rel[0],
            "group": rel[1] if len(rel) == 3 else None,
            "file": name,
            "func": func,
            "contract": contract,
        })
    return nodes, problems


def build():
    scanned = scan_local()
    nodes, problems = scan(scanned["files"])
    obj = {
        "root": "algorithm",
        "node_count": len(nodes),
        "problems": problems,
        "nodes": nodes,
    }
    obj["generated_at"] = scanned["generated_at"]
    return obj


def write(obj):
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_name(OUTPUT.name + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, OUTPUT)
    return OUTPUT


# ── 兼容空壳：旧文件仍可 import，不生效、无副作用 ─────────
def declarer(name=None, display_name=None, category=None, inputs=None, outputs=None, **kw):
    def register(func):
        return func
    return register


register_calc = declarer
register_act = declarer
register_evaluate = declarer


def register_function(name=None, display_name=None):
    def decorator(func):
        return func
    return decorator


if __name__ == "__main__":
    obj = build()
    if obj["problems"]:
        for p in obj["problems"]:
            print("✗", p)
        print(f"\n拒绝写入：{len(obj['problems'])} 处问题")
        raise SystemExit(1)
    write(obj)
    print(f"✓ {obj['generated_at']}  nodes={obj['node_count']}")
