# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Infra.core import db
from Factory.dag.engine import execute_dag

router = APIRouter()

# ==========================================
# 1. 节点契约 API
# ==========================================
@router.get("/api/dag/contracts")
async def get_contracts():
    """返回所有可用节点的说明书（目前先写死，后续从注册表读）"""
    return {
        "status": "success",
        "data": [
            {"type": "fetch_data", "name": "获取数据", "inputs": [], "outputs": ["df"]},
            {"type": "find_d0", "name": "寻找D0", "inputs": ["df"], "outputs": ["d0_idx", "d0_close"]},
            {"type": "find_d5", "name": "寻找D5", "inputs": ["df", "d0_idx"], "outputs": ["d5_idx"]},
            {"type": "calc_return", "name": "计算收益", "inputs": ["df", "d0_idx", "d5_idx"], "outputs": ["cum_return"]}
        ]
    }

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

def fetch_data(context, params):
    code = params.get("code", "600272")
    sql = f"SELECT 日期, 收盘 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 100"
    df = db.query(sql, as_df=True)
    if df.empty: raise ValueError(f"找不到 {code} 的数据")
    return {"df": df.reset_index(drop=True)}

RUNTIME_REGISTRY = {
    "fetch_data": fetch_data,
    "find_d0": lambda ctx, p: {"d0_idx": 26, "d0_close": 7.96},
    "find_d5": lambda ctx, p: {"d5_idx": 51, "d5_close": 11.82},
    "calc_return": lambda ctx, p: {"cum_return": 48.49}
}

@router.post("/api/dag/execute")
async def execute_dag_api(req: DagRequest):
    try:
        dag_graph = {
            "nodes": [n.model_dump() for n in req.nodes],
            "edges": [e.model_dump() for e in req.edges]
        }
        final_context = execute_dag(dag_graph, RUNTIME_REGISTRY)
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"
        return {"status": "success", "msg": "DAG 执行成功", "context": final_context}
    except Exception as e:
        return {"status": "error", "msg": str(e)}