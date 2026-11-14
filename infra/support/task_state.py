# -*- coding: utf-8 -*-
"""task_state.py —— 视觉状态机（信号灯）本地存储"""
import json
import os
from infra.core.paths import REBUILD_DIR

def _state_file() -> str:
    return os.path.join(REBUILD_DIR, "active_tasks.json")

def get_tasks() -> dict:
    target = _state_file()
    if not os.path.exists(target):
        return {}
    try:
        with open(target, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}

def save_tasks(data: dict) -> str:
    target = _state_file()
    with open(target, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return target