# -*- coding: utf-8 -*-
"""scan_local.py —— 全库唯一遍历器

role: 全库唯一遍历器：一次遍历同时出 tree（目录树）与 files（扁平清单）
not_do: 不判契约、不做校验、不写盘（落盘归 support/split_join 与 support/domain/asset_request）
surface: scan_local(root=None, ignore=None) -> {generated_at, root, tree, files}；IGNORE
debt: 头注释仍写"给 asset_rebuild 落 architect.json"，落盘早已交给 split_join

规则：
1. 忽略表只此一处，想加就改 IGNORE
2. 调用方不得自己 walk
3. generated_at 最后插入，不参与比对
"""
from __future__ import annotations

from pathlib import Path

from infra.support.tools.time_utils import make_timestamp

ROOT = Path(__file__).resolve().parents[2]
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
        elif entry.is_file():
            st = entry.stat()
            files.append({"path": child_rel, "size": st.st_size, "mtime": int(st.st_mtime)})
            children.append({"name": entry.name, "type": "file", "path": child_rel})
    return {
        "name": path.name if rel else ".",
        "type": "directory",
        "path": rel,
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
