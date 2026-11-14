# -*- coding: utf-8 -*-
"""rebuild_snapshot.py —— 重构任务全量快照读写（看板+状态）"""
import json
import os
import glob
from infra.core.paths import REBUILD_DIR
from calculators.utils.time_utils import make_timestamp
from datetime import datetime

def get_latest_snapshot() -> dict:
    """扫描所有按天文件夹，读取最新的全量快照。如果没有则返回默认空结构。"""
    # 匹配所有 YYYYMMDD 文件夹里的 rebuild_task_*.json
    pattern = os.path.join(REBUILD_DIR, "*", "rebuild_task_*.json")
    files = glob.glob(pattern)
    
    if not files:
        return {
            "board": {
                "plan_spec": "",
                "current_task": {"title": "", "intent": "", "start_git": ""},
                "last_git": "",
                "history": []
            },
            "active_tasks": {}
        }
    
    # 按文件路径字符串降序排序，第一个就是最新的
    files.sort(reverse=True)
    latest_file = files[0]
    
    try:
        with open(latest_file, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {
            "board": {"plan_spec": "读取失败", "current_task": {}, "last_git": "", "history": []},
            "active_tasks": {}
        }

def save_snapshot(board_data: dict, active_tasks_data: dict) -> str:
    """全量保存当前状态，生成带时间戳的按天快照文件"""
    # 1. 获取标准时间戳 (YYMMDD_HHMM)
    ts = make_timestamp()
    
    # 2. 建日期文件夹 (YYYYMMDD)
    today_str = datetime.now().strftime("%Y%m%d")
    daily_dir = os.path.join(REBUILD_DIR, today_str)
    os.makedirs(daily_dir, exist_ok=True)
    
    # 3. 组装全量数据
    payload = {
        "board": board_data,
        "active_tasks": active_tasks_data
    }
    
    # 4. 写入文件
    filename = f"rebuild_task_{ts}.json"
    target = os.path.join(daily_dir, filename)
    
    with open(target, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        
    return target