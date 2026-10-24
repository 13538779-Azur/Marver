# -*- coding: utf-8 -*-
"""
Strategies/work_orders.py —— 策略工单管理
职责：管理前端保存的工单配置（本地 JSON 快照）。
"""
import os
import sys
import json

# 动态解决直接运行时的模块导入问题
_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(_current_dir)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core.paths import DATA_DIR

# 定义本地存储路径：Marver/data/work_orders/
WORK_ORDER_DIR = os.path.join(DATA_DIR, "work_orders")
os.makedirs(WORK_ORDER_DIR, exist_ok=True)

def save_work_order(name: str, params_json: dict):
    """保存工作单，按名称存入本地 JSON 文件"""
    if not name.strip():
        raise ValueError("工作单名称不能为空")
        
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(params_json, f, ensure_ascii=False, indent=2)
    return True

def list_work_orders():
    """扫描本地目录，返回所有可用工作单列表"""
    results = []
    if not os.path.exists(WORK_ORDER_DIR):
        return results
        
    for filename in os.listdir(WORK_ORDER_DIR):
        if filename.endswith(".json"):
            name = filename[:-5]
            # 顺便尝试读取一下说明，如果有的话
            file_path = os.path.join(WORK_ORDER_DIR, filename)
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    desc = data.get("description", "无说明")
            except Exception:
                desc = "读取失败"
                
            results.append({
                "name": name,
                "description": desc
            })
    # 按名称倒序排，最新的在前面
    return sorted(results, key=lambda x: x["name"], reverse=True)

def get_work_order_params(name: str):
    """根据名称读取工作单的完整参数字典"""
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    if not os.path.exists(file_path):
        return None
        
    with open(file_path, "r", encoding="utf-8") as f:
        return json.load(f)

if __name__ == "__main__":
    # 简单自测
    print("测试保存工单...")
    save_work_order("test_v1", {"description": "测试说明", "stage_S": 75})
    print("当前工单列表:", list_work_orders())
    print("读取工单参数:", get_work_order_params("test_v1"))
