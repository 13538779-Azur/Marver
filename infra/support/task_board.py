# -*- coding: utf-8 -*-
"""task_board.py —— 任务看板文件读写"""
import json
from pathlib import Path

def _data_dir() -> Path:
    for p in Path(__file__).resolve().parents:
        cand = p / "data"
        if cand.is_dir() and (p / "calculators").is_dir():
            return cand
    raise RuntimeError("未找到 Marver/data/ 目录")

def _board_file() -> Path:
    return _data_dir() / "task_board.json"

def get_board() -> dict:
    """读取看板，如果不存在则返回默认结构"""
    target = _board_file()
    if not target.exists():
        return {
            "progress": "当前主攻：A 模块\n- 进行中...",
            "architecture": [],
            "ripples": []
        }
    try:
        return json.loads(target.read_text(encoding="utf-8"))
    except Exception:
        return {"progress": "读取失败，请检查 JSON 格式", "architecture": [], "ripples": []}

def save_board(data: dict) -> Path:
    """覆盖保存看板"""
    target = _board_file()
    target.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8"
    )
    return target