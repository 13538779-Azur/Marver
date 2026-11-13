# -*- coding: utf-8 -*-
"""asset_scanner.py —— 扫描 calculators/ 物理目录，返回函数级资产清单"""
import ast
from pathlib import Path

def _find_calc_root() -> Path:
    """从本文件向上找，定位包含 calculators/ 的项目根"""
    for p in Path(__file__).resolve().parents:
        cand = p / "calculators"
        if cand.is_dir():
            return cand
    raise RuntimeError("未找到 calculators/ 目录")

def scan_assets() -> list[dict]:
    root = _find_calc_root()
    result = []
    for py in sorted(root.rglob("*.py")):
        rel = py.relative_to(root)
        if len(rel.parts) < 2:  # 根下散落文件，无 category
            continue
        category = rel.parts[0]
        try:
            tree = ast.parse(py.read_text(encoding="utf-8"))
        except SyntaxError:
            continue
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                result.append({
                    "category": category,
                    "file": str(rel),
                    "func": node.name,
                })
    return result