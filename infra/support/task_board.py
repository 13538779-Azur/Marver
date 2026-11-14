# -*- coding: utf-8 -*-
"""task_board.py —— 任务看板文件读写"""
import json
import os
from infra.core.paths import REBUILD_DIR

def _board_file() -> str:
    return os.path.join(REBUILD_DIR, "task_board.json")

def get_board() -> dict:
    target = _board_file()
    if not os.path.exists(target):
        return {
            "plan_spec": "",
            "current_task": {"title": "", "intent": "", "start_git": ""},
            "last_git": "",
            "history": []
        }
    try:
        with open(target, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {"plan_spec": "读取失败，请检查 JSON 格式", "current_task": {}, "last_git": "", "history": []}

def save_board(data: dict) -> str:
    target = _board_file()
    with open(target, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return target