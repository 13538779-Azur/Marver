# -*- coding: utf-8 -*-
"""algorithm/labels/label_get.py —— 取数：本地定义文件 → 定义原文。

职责边界
  只做：定位文件、读、返回原文。
  不做：校验（label_defs 做）、分档（label_classify 做）、碰数据库或业务数据。

现在读本地 JSON；将来换表时只改这一处，函数签名与返回形状不变。

返回
  {"def_version": str|None, "payload": {"groups": [...], "labels": [...]}}
"""
from __future__ import annotations

import json
import os
from processing.store_local import CONFIG_DIR

DEFAULT_PATH = os.path.join(CONFIG_DIR, "label_params", "latest.json")   # 路径口径唯一源：store_local.CONFIG_DIR


def get(path: str | None = None) -> dict:
    """读定义原文。路径缺省用 DEFAULT_PATH；文件缺失时抛 FileNotFoundError，不吞。"""
    p = path or os.environ.get("MARVER_LABEL_DEFS") or DEFAULT_PATH
    with open(p, encoding="utf-8") as f:
        body = json.load(f)

    if not isinstance(body, dict) or "payload" not in body:
        raise ValueError(f"❌ 定义文件形状不对（缺 payload）: {p}")

    payload = body.get("payload") or {}
    return {
        "def_version": body.get("def_version"),
        "payload": {
            "groups": payload.get("groups") or [],
            "labels": payload.get("labels") or [],
        },
    }
