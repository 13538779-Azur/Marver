# -*- coding: utf-8 -*-
import os
import sys
import json

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(_current_dir)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core.paths import DATA_DIR
from infrastructure.core import db_io

WORK_ORDER_DIR = os.path.join(DATA_DIR, "work_orders")
os.makedirs(WORK_ORDER_DIR, exist_ok=True)

def save_work_order(name: str, params_json: dict):
    """保存工作单：写入 JSON 并入库，返回各环节状态"""
    if not name.strip():
        raise ValueError("工作单名称不能为空")
    
    # 生成 run_id (时间戳)
    import datetime
    run_id = f"S_{datetime.datetime.now().strftime('%y%m%d_%H%M%S')}"
    
    # 1. 写 JSON
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(params_json, f, ensure_ascii=False, indent=2)
        
    # 2. 写 DB (只把 _H 结尾的字段入库，并带上 run_id)
    db_saved = False
    db_params = {k: v for k, v in params_json.items() if k.endswith("_H")}
    if db_params:
        db_io.set_params_batch(profile=name, group="work_order", params_dict=db_params, run_id=run_id)
        db_saved = True
        
    return {"json_saved": True, "db_saved": db_saved}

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
