# -*- coding: utf-8 -*-
"""core/runner.py —— 业务调度中心 (包工头)"""
import json
import os
from datetime import datetime
from pathlib import Path
import pandas as pd
import threading

from Infra.core import db
from Infra.core.paths import DATA_RUNS

def gen_run_id(run_type="T"):
    """生成精确到分钟的 run_id"""
    now = datetime.now()
    return f"{run_type}_{now.strftime('%y%m%d_%H%M')}"

def create_run_dirs(run_id):
    """创建双轨目录：正式档案区 + 调试输出区"""
    run_dir = os.path.join(DATA_RUNS, run_id)
    os.makedirs(run_dir, exist_ok=True)
    
    # 统一返回同一个目录，废弃双轨制
    return run_dir, run_dir

def _save_persist_data(persist_dict, target_dir):
    """统一落盘逻辑"""
    if not persist_dict:
        return
    for filename, content in persist_dict.items():
        file_path = os.path.join(target_dir, filename)
        if filename.endswith(".json"):
            with open(file_path, "w", encoding="utf-8") as f:
                json.dump(content, f, ensure_ascii=False, indent=2)
        elif filename.endswith(".txt") or filename.endswith(".md"):
            with open(file_path, "w", encoding="utf-8") as f:
                f.write(str(content))
        elif filename.endswith(".csv") and hasattr(content, "to_csv"):
            content.to_csv(file_path, index=False)
        elif filename.endswith(".parquet") and hasattr(content, "to_parquet"):
            content.to_parquet(file_path, index=False)

def save_run_changes(run_id, changes):
    """保存参数快照到正式档案区"""
    run_dir, _ = create_run_dirs(run_id)
    path = os.path.join(run_dir, f"params_H_{run_id}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(changes, f, ensure_ascii=False, indent=2)

PARQUET_LOCK = threading.Lock()
