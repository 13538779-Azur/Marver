# -*- coding: utf-8 -*-
"""architect_scanner.py —— 扫描项目物理目录，生成树形架构"""
import json
from pathlib import Path

EXCLUDE_DIRS = {"venv", "__pycache__", ".git", "node_modules", "data", "dist", "build", ".vscode"}
ALLOWED_SUFFIXES = {".py", ".tsx", ".ts", ".js", ".json", ".yaml", ".yml", ".md", ".txt", ".rst"}
TRUNCATE_DIRS = {"Qlib_src"}

def _find_root() -> Path:
    for p in Path(__file__).resolve().parents:
        if (p / "calculators").is_dir() and (p / "infra").is_dir():
            return p
    raise RuntimeError("未找到 Marver 项目根目录")

def _build_tree(directory: Path, root_path: Path, is_truncated: bool = False) -> dict:
    node_name = directory.name if directory != root_path else root_path.name
    rel_path = str(directory.relative_to(root_path)).replace("\\", "/") if directory != root_path else "."
    
    node = {"name": node_name, "type": "directory", "path": rel_path, "children": []}
    
    if is_truncated:
        return node

    try:
        for item in sorted(directory.iterdir(), key=lambda x: (not x.is_dir(), x.name)):
            if item.is_dir():
                if item.name in EXCLUDE_DIRS:
                    continue
                child_truncated = item.name in TRUNCATE_DIRS
                node["children"].append(_build_tree(item, root_path, child_truncated))
            else:
                if item.suffix.lower() in ALLOWED_SUFFIXES:
                    # 过滤掉 __init__.py
                    if item.name == "__init__.py":
                        continue
                    file_rel_path = str(item.relative_to(root_path)).replace("\\", "/")
                    node["children"].append({
                        "name": item.name, 
                        "type": "file",
                        "path": file_rel_path
                    })
    except PermissionError:
        pass
        
    return node

def _data_dir() -> Path:
    root = _find_root()
    rebuild_dir = root / "data" / "rebuild"
    rebuild_dir.mkdir(parents=True, exist_ok=True)
    return rebuild_dir

def generate_architect_tree() -> Path:
    root = _find_root()
    tree = _build_tree(root, root)
    target = _data_dir() / "architect.json"
    target.write_text(json.dumps(tree, ensure_ascii=False, indent=2), encoding="utf-8")
    return target