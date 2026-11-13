# -*- coding: utf-8 -*-
"""task_state.py —— 视觉状态机（信号灯）本地存储"""
import json
from pathlib import Path

def _data_dir() -> Path:
    for p in Path(__file__).resolve().parents:
        cand = p / "data" / "rebuild"
        if cand.parent.is_dir():
            cand.mkdir(parents=True, exist_ok=True)
            return cand
    raise RuntimeError("未找到 Marver/data/ 目录")

def _state_file() -> Path:
    return _data_dir() / "active_tasks.json"

def get_tasks() -> dict:
    """返回结构: { "path::func": { "role": "main", "level": "file", "status": "modifying" } }"""
    target = _state_file()
    if not target.exists():
        return {}
    try:
        return json.loads(target.read_text(encoding="utf-8"))
    except Exception:
        return {}

def save_tasks(data: dict) -> Path:
    target = _state_file()
    target.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return target