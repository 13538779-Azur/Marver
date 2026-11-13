# -*- coding: utf-8 -*-
"""conflict.py —— 批量注册时的冲突收集器

用途：批量 import 时不阻塞 input()，把冲突记录下来，跑完统一导出。
激活方式：脚本开头调 activate()，结束调 deactivate()。
"""
import json
import os

_active = False
_records = []


def activate():
    global _active
    _active = True
    _records.clear()


def deactivate():
    global _active
    _active = False


def is_active() -> bool:
    return _active


def record(kind: str, name: str, detail: dict):
    """记录一条冲突。
    kind: "different" | "new" | "error"
    """
    _records.append({"kind": kind, "name": name, "detail": detail})


def all_records() -> list:
    return list(_records)


def dump(path: str):
    """导出到 JSON 文件。"""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(_records, f, ensure_ascii=False, indent=2)
    return path
