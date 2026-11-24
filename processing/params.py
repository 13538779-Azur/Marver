# -*- coding: utf-8 -*-
"""params.py —— params 表读取：group_name → {key: 值}"""
from __future__ import annotations

import json

from infra.core import db


def load_params(group_name: str) -> dict:
    """读该组 enabled=1 的全部参数，param_json 解析成 Python 值"""
    rows = db.query(
        "SELECT `key`, param_json FROM params WHERE group_name = %s AND enabled = 1",
        (group_name,),
    )
    out = {}
    for r in rows:
        try:
            out[r["key"]] = json.loads(r["param_json"])
        except Exception as e:
            print(f"⚠️ params {group_name}.{r['key']} 解析失败: {e}")
    return out


def params_of_func(func: str) -> dict:
    """按函数名取表参数：组名 = 函数所在文件 stem（不带 .py）"""
    from infra.contracts.registry import build
    stem = next((n["file"] for n in build()["nodes"] if n["func"] == func), None)
    return load_params(stem[:-3]) if stem else {}
