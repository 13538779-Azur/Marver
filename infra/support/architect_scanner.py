# -*- coding: utf-8 -*-
"""architect_scanner.py —— 扫描项目物理目录，生成树形架构"""
import json
import os
from pathlib import Path
from infra.core.paths import BASE_DIR, REBUILD_DIR

EXCLUDE_DIRS = {"venv", "__pycache__", ".git", "node_modules", "data", "dist", "build", ".vscode"}
ALLOWED_SUFFIXES = {".py", ".tsx", ".ts", ".js", ".json", ".yaml", ".yml", ".md", ".txt", ".rst"}
TRUNCATE_DIRS = {"Qlib_src"}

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

def generate_architect_tree() -> str:
    root_path = Path(BASE_DIR)
    tree = _build_tree(root_path, root_path)
    target = os.path.join(REBUILD_DIR, "architect.json")
    with open(target, "w", encoding="utf-8") as f:
        json.dump(tree, f, ensure_ascii=False, indent=2)
    return target
