# -*- coding: utf-8 -*-
"""store_local.py —— processing 的唯一本地存储出口（模块配置 / 记录表）

数据路径只在这里决定：模块配置在 data/module_config/<module>/，
记录表在 data/records/<name>.json。将来换表只换这里。
"""
from __future__ import annotations

import json
import os

from infra.core.paths import DATA_DIR
from infra.contracts.tools.time_utils import make_timestamp

CONFIG_DIR = os.path.join(DATA_DIR, "module_config")
RECORD_DIR = os.path.join(DATA_DIR, "records")


def _ensure(path: str) -> str:
    os.makedirs(path, exist_ok=True)
    return path


# ═══ 模块配置（图纸等） ═══
def save_module(module: str, payload, description: str = "") -> dict:
    def_version = f"{module}_{make_timestamp()}"
    base = _ensure(os.path.join(CONFIG_DIR, module))
    body = {"module": module, "def_version": def_version,
            "description": description, "payload": payload}
    for name in (f"{def_version}.json", "latest.json"):
        with open(os.path.join(base, name), "w", encoding="utf-8") as f:
            json.dump(body, f, ensure_ascii=False, indent=2)
    return {"def_version": def_version, "payload": payload}


def latest_module(module: str) -> dict:
    path = os.path.join(CONFIG_DIR, module, "latest.json")
    if not os.path.exists(path):
        return {"def_version": None, "payload": None}
    with open(path, encoding="utf-8") as f:
        body = json.load(f)
    return {"def_version": body.get("def_version"), "payload": body.get("payload")}


# ═══ 记录表（案例池等） ═══
def _record_path(name: str) -> str:
    return os.path.join(_ensure(RECORD_DIR), f"{name}.json")


def save_records(name: str, rows) -> dict:
    rows = list(rows or [])
    with open(_record_path(name), "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)
    return {"name": name, "count": len(rows)}


def load_records(name: str) -> list:
    path = _record_path(name)
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []


def append_record(name: str, row: dict) -> dict:
    rows = load_records(name)
    rows.append(row)
    return save_records(name, rows)
