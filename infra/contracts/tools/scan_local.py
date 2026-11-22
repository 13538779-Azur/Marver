# -*- coding: utf-8 -*-
"""scan_local.py —— 全库唯一遍历器

一次遍历，两形态：
  tree  : 目录树（给 asset_rebuild 落 architect.json）
  files : 扁平清单（给 registry / validate 用）

规则：
  1. 忽略表只此一处，想加就改 IGNORE
  2. 调用方不得自己 walk
  3. generated_at 最后插入，不参与比对
"""
from __future__ import annotations

from pathlib import Path

from infra.contracts.tools.time_utils import make_timestamp

ROOT = Path(__file__).resolve().parents[3]
SUFFIXES = {".py", ".tsx", ".ts", ".js", ".json", ".yaml", ".yml", ".md", ".txt", ".rst"}
IGNORE = {
    "data", ".git", "__pycache__",".DS_Store", "__init__.py", 
    "node_modules", ".venv", "venv", "dist", "build",
    ".pytest_cache", ".mypy_cache", ".next", ".cache",
    "qlib_src",
}

def _walk(path: Path, rel: str, files: list, ignore: set) -> dict:
    children = []
    for entry in sorted(path.iterdir(), key=lambda p: (p.is_file(), p.name)):
        if entry.name in ignore or entry.name.startswith("."):
            continue

        child_rel = f"{rel}/{entry.name}" if rel else entry.name
        if entry.is_dir():
            children.append(_walk(entry, child_rel, files, ignore))
        elif entry.is_file() and entry.suffix.lower() in SUFFIXES:
            st = entry.stat()
            files.append({"path": child_rel, "size": st.st_size, "mtime": int(st.st_mtime)})
            children.append({"name": entry.name, "type": "file", "path": child_rel})
    return {
        "name": path.name if rel else ".",
        "type": "directory",
        "path": rel or ".",
        "children": children,
    }


def scan_local(root=None, ignore=None) -> dict:
    """一次遍历，返回 tree + files。时间戳在最后。"""
    base = Path(root).resolve() if root else ROOT
    ignore_set = set(ignore) if ignore is not None else set(IGNORE)

    files: list = []
    tree = _walk(base, "", files, ignore_set)

    obj = {
        "root": str(base.name),
        "file_count": len(files),
        "tree": tree,
        "files": files,
    }
    obj["generated_at"] = make_timestamp()
    return obj
