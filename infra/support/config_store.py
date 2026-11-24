# -*- coding: utf-8 -*-
"""config_store.py —— 模块配置的本地存储（module_config 的本地版）

与表 module_config(module, def_version, payload, description) 同形：
  save_module_config(module, payload, description) -> {"def_version", "payload"}
  latest(module)                                  -> {"def_version", "payload"}

落盘：data/module_config/<module>/<def_version>.json + latest.json
稳定后把这两个函数换成 REPLACE INTO，调用方一行不用改。
"""
from __future__ import annotations

import json
import os

from infra.core.paths import DATA_DIR
from infra.contracts.tools.time_utils import make_timestamp

CONFIG_DIR = os.path.join(DATA_DIR, "module_config")


def _module_dir(module: str) -> str:
    path = os.path.join(CONFIG_DIR, module)
    os.makedirs(path, exist_ok=True)
    return path


def save_module_config(module: str, payload: dict, description: str = "") -> dict:
    def_version = f"{module}_{make_timestamp()}"
    base = _module_dir(module)

    body = {"module": module, "def_version": def_version,
            "description": description, "payload": payload}
    with open(os.path.join(base, f"{def_version}.json"), "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    with open(os.path.join(base, "latest.json"), "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)

    return {"def_version": def_version, "payload": payload}


def latest(module: str) -> dict:
    path = os.path.join(CONFIG_DIR, module, "latest.json")
    if not os.path.exists(path):
        return {"def_version": None, "payload": None}
    with open(path, encoding="utf-8") as f:
        body = json.load(f)
    return {"def_version": body.get("def_version"), "payload": body.get("payload")}
