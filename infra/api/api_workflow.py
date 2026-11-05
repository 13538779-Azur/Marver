# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Infra.core import db
from Factory.dag.engine import execute_dag

router = APIRouter()

# ==========================================
# 1. 真实取数节点
# ==========================================
def fetch_data(context, params):
    code = params.get("code", "600272")
    sql = f"SELECT 日期, 收盘 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 100"
    df = db.query(sql, as_df=True)
    if df.empty: raise ValueError(f"找不到 {code} 的数据")
    return {"df": df.reset_index(drop=True)}

# ==========================================
# 2. 节点注册表 (暂时先用真实的取数 + Mock的算账)
# ==========================================
RUNTIME_REGISTRY = {
    "fetch_data": fetch_data,
    "find_d0": lambda ctx, p: {"d0_idx": 26, "d0_close": 7.96},
    "find_d5": lambda ctx, p: {"d5_idx": 51, "d5_close": 11.82},
    "calc_return": lambda ctx, p: {"cum_return": 48.49}
}

# ==========================================
# 3. DAG 执行接口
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