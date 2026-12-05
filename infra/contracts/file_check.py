# -*- coding: utf-8 -*-
"""file_check.py —— 文件级校验（四段齐全）

role: 对 file 口的 .py 检查头部四段 role / not_do / surface / debt 是否齐全，出统一形状 problems
not_do: 不判算法契约（registry）、不判前端（viteCheck）、不写盘
surface: check(files) -> {"problems": [...], "docs": {path: 四段}}
debt: 按文本找模块 docstring（不走 AST）；非 .py 直接放过；内容读取是第二次 IO
"""
from __future__ import annotations

import os
import re

from infra.core.paths import BASE_DIR

KEYS = ("role", "not_do", "surface", "debt")
_KEY_RE = re.compile(r"^\s*(role|not_do|surface|debt)\s*:\s*(.*?)\s*$")


def _module_doc(text: str):
    """取模块 docstring 正文；跳过 shebang / coding / 注释 / 空行。"""
    lines = text.split("\n")
    i = 0
    while i < len(lines) and (not lines[i].strip() or lines[i].lstrip().startswith("#")):
        i += 1
    if i >= len(lines):
        return None
    head = lines[i].lstrip()
    q = head[:3]
    if q not in ('"""', "'''"):
        return None
    body = head[3:]
    if q in body:
        return body.split(q)[0]
    parts = [body]
    for j in range(i + 1, len(lines)):
        if q in lines[j]:
            parts.append(lines[j].split(q)[0])
            return "\n".join(parts)
        parts.append(lines[j])
    return None


def _four(doc: str) -> dict:
    out = {}
    for line in (doc or "").split("\n"):
        m = _KEY_RE.match(line)
        if m and m.group(1) not in out:
            out[m.group(1)] = m.group(2)
    return out


def check(files) -> dict:
    """file 口：只判 .py 的四段，其余放过。"""
    problems, docs = [], {}
    for f in files or []:
        rel = f.get("path") or ""
        if not rel.endswith(".py"):
            continue
        abs_path = os.path.join(BASE_DIR, rel)
        try:
            with open(abs_path, encoding="utf-8") as fh:
                text = fh.read()
        except OSError as e:
            problems.append({"path": rel, "line": 0, "code": "file-read",
                             "level": "error", "msg": str(e)})
            continue
        doc = _module_doc(text)
        if doc is None:
            problems.append({"path": rel, "line": 1, "code": "doc-missing",
                             "level": "error", "msg": "没有模块 docstring"})
            continue
        got = _four(doc)
        docs[rel] = got
        miss = [k for k in KEYS if not got.get(k)]
        if miss:
            problems.append({"path": rel, "line": 1, "code": "doc-key-missing",
                             "level": "warn", "msg": "四段缺: " + ", ".join(miss)})
    return {"problems": problems, "docs": docs}
