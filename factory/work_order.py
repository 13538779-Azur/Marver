# -*- coding: utf-8 -*-
import os
import sys
import json

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(_current_dir)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from Infra.coordinate.paths import DATA_DIR

WORK_ORDER_DIR = os.path.join(DATA_DIR, "work_orders")
os.makedirs(WORK_ORDER_DIR, exist_ok=True)

def save_work_order(name: str, params_json: dict):
    """保存工作单：纯粹写入本地 JSON 文件"""
    if not name.strip():
        raise ValueError("工作单名称不能为空")
    
    # 剔除前端可能混入的运行时元数据，保持图纸纯净
    clean_params = {k: v for k, v in params_json.items() if k != "_run_id"}
    
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(clean_params, f, ensure_ascii=False, indent=2)
        
    return {"json_saved": True}

def list_work_orders():
    results = []
    if not os.path.exists(WORK_ORDER_DIR):
        return results
    for filename in os.listdir(WORK_ORDER_DIR):
        if filename.endswith(".json"):
            results.append({"name": filename[:-5]})
    return sorted(results, key=lambda x: x["name"], reverse=True)

def get_work_order_params(name: str):
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    if not os.path.exists(file_path):
        return None
    with open(file_path, "r", encoding="utf-8") as f:
        return json.load(f)
