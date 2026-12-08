"""
algorithm/labels/label_get.py —— 取数：本地定义文件 → 定义原文。

职责边界
只做：定位文件、读、返回原文。
不做：校验（label_defs 做）、分档（label_classify 做）、碰数据库或业务数据。

现在读本地 JSON；将来换表时只改这一处，函数签名与返回形状不变。

返回
{"def_version": str|None, "payload": {...原样透传...}}
payload 不做字段白名单：定义文件里有什么就带什么，上层自己校验。

role: 取数：定位本地定义文件、读、返回定义原文
not_do: 不校验（label_defs）、不分档（label_classify）、不碰数据库或业务数据
surface: default_path() ；get(path=None) -> dict
debt: 当前只读本地 JSON；换表时只改这一处，签名与返回形状不变
"""
from __future__ import annotations

import json
import os

from infra.support.domain.config_request import CONFIG_DIR, latest_config_path

def default_path() -> str:
    """路径口径唯一源：store_local 的最新版本文件；老目录退 latest.json。"""
    return latest_config_path("label_params") or os.path.join(CONFIG_DIR, "label_params", "latest.json")


def get(path: str | None = None) -> dict:
    """读定义原文。路径缺省用 default_path()；文件缺失时抛 FileNotFoundError，不吞。"""
    p = path or os.environ.get("MARVER_LABEL_DEFS") or default_path()
    with open(p, encoding="utf-8") as f:
        body = json.load(f)

    if not isinstance(body, dict) or not isinstance(body.get("payload"), dict):
        raise ValueError(f"❌ 定义文件形状不对（缺 payload）: {p}")

    return {
        "def_version": body.get("def_version"),
        "payload": body["payload"],
    }
