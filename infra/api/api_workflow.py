# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Factory.dag.engine import execute_dag
from Factory.contracts.node_specs import NODE_SPECS
from Factory.contracts.registry import RUNTIME_REGISTRY

# 🌟 核心动作：导入业务节点文件，触发 @register_node 自动注册！
import Factory.nodes.anchors
import Factory.nodes.evaluation # 🌟 补上了这句！

router = APIRouter()

@router.get("/api/dag/contracts")
async def get_contracts():
    data = [{"type": k, **v} for k, v in NODE_SPECS.items()]
    return {"status": "success", "data": data}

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