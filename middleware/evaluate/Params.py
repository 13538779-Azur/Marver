# -*- coding: utf-8 -*-
"""evaluate · 评价边界参数（支持外部修改和持久化）"""

import json
import os

CONFIG_FILE = os.path.join(os.path.dirname(__file__), "eval_config.json")

PARAMS = {
    "macro_window": {"value": 20, "dtype": "int"},
    "macro_up_th":  {"value": 0.10, "dtype": "float"},
    "macro_dn_th":  {"value": -0.10, "dtype": "float"},
    "micro_window": {"value": 1, "dtype": "int"},
    "micro_up_th":  {"value": 0.02, "dtype": "float"},
    "micro_dn_th":  {"value": -0.02, "dtype": "float"},
}

def get_params() -> dict:
    """读取配置：优先读 JSON 文件，没有就用代码里的默认值。"""
    p = {k: v["value"] for k, v in PARAMS.items()}
    if os.path.exists(CONFIG_FILE):
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                p.update(json.load(f))
        except Exception:
            pass
    return p

def save_params(new_params: dict):
    """保存最新配置到 JSON 文件。"""
    with open(CONFIG_FILE, "w", encoding="utf-8") as f:
        json.dump(new_params, f, indent=4)
    print("✅ 顶层参数已保存")
