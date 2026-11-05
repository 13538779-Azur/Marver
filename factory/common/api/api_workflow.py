# -*- coding: utf-8 -*-
"""api_workflow.py —— 流程编排与执行域 (包含 DAG 运行、算子契约、工单管理)"""
import os
import json
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Infra.core import db
from Infra.core.paths import DATA_DIR
from Factory.common.dag.engine import execute_dag

router = APIRouter()

# ==========================================
# 1. 算子契约 API
# ==========================================
MOCK_CONTRACT = [
    {"node_key": "fetch_data", "type": "operator", "name": "获取行情数据", "inputs": [], "outputs": ["df"], "params": [{"key": "code", "type": "string", "default": "600272"}]},
    {"node_key": "find_d0", "type": "operator", "name": "寻找 D0", "inputs": ["df"], "outputs": ["d0_idx"], "params": []},
    {"node_key": "find_d5", "type": "operator", "name": "寻找 D5", "inputs": ["df", "d0_idx"], "outputs": ["d5_idx"], "params": []},
    {"node_key": "calc_return", "type": "operator", "name": "计算收益", "inputs": ["df", "d0_idx", "d5_idx"], "outputs": ["cum_return"], "params": []}
]

@router.get("/api/contract")
async def get_contract():
    return {"status": "success", "data": MOCK_CONTRACT}

# ==========================================
# 2. DAG 执行 API
# ==========================================
class NodeModel(BaseModel):
    id: str
    type: str
    params: Dict[str, Any] = {}

class EdgeModel(BaseModel):
    source: str
    target: str

class DagRequest(BaseModel):
    nodes: List[NodeModel]
    edges: List[EdgeModel]

# 临时的算子注册表，明天移入 Factory/common/dag/registry.py
def fetch_data(context, params):
    code = params.get("code", "600272")
    df = db.query(f"SELECT 日期, 收盘 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 100", as_df=True)
    return {"df": df.reset_index(drop=True)}

def find_d0(context, params):
    df = context.get("df")
    return {"d0_idx": int(df['收盘'].idxmin())}

def find_d5(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    return {"d5_idx": int(df[int(d0_idx):]['收盘'].idxmax())}

def calc_return(context, params):
    from Factory.calc.base_calculators import calc_cum_return
    df = context.get("df")
    ret = calc_cum_return(df, context.get("d0_idx"), context.get("d5_idx"))
    return {"cum_return": ret}

NODE_REGISTRY = {
    "fetch_data": fetch_data,
    "find_d0": find_d0,
    "find_d5": find_d5,
    "calc_return": calc_return
}

@router.post("/api/dag/execute")
async def execute_dag_api(req: DagRequest):
    try:
        dag_graph = {"nodes": [n.model_dump() for n in req.nodes], "edges": [e.model_dump() for e in req.edges]}
        final_context = execute_dag(dag_graph, NODE_REGISTRY)
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"
        return {"status": "success", "msg": "DAG 执行成功", "context": final_context}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ==========================================
# 3. 工单管理 API
# ==========================================
WORK_ORDER_DIR = os.path.join(DATA_DIR, "work_orders")
os.makedirs(WORK_ORDER_DIR, exist_ok=True)

@router.get("/api/work_orders")
async def list_work_orders():
    results = []
    if os.path.exists(WORK_ORDER_DIR):
        for filename in os.listdir(WORK_ORDER_DIR):
            if filename.endswith(".json"):
                results.append({"name": filename[:-5]})
    return {"status": "success", "data": sorted(results, key=lambda x: x["name"], reverse=True)}

@router.get("/api/work_orders/{name}")
async def get_work_order_params(name: str):
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    if not os.path.exists(file_path):
        return {"status": "error", "msg": "工作单不存在"}
    with open(file_path, "r", encoding="utf-8") as f:
        return {"status": "success", "params": json.load(f)}

@router.post("/api/work_orders")
async def save_work_order(payload: dict):
    name = payload.get("order_name", "").strip()
    if not name:
        return {"status": "error", "msg": "工作单名称不能为空"}
    
    clean_params = {k: v for k, v in payload.items() if k != "_run_id"}
    file_path = os.path.join(WORK_ORDER_DIR, f"{name}.json")
    with open(file_path, "w", encoding="utf-8") as f:
        json.dump(clean_params, f, ensure_ascii=False, indent=2)
    return {"status": "success", "json_saved": True, "db_saved": False}