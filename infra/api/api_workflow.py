# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Infra.core import db
from Factory.dag.engine import execute_dag
from Factory.contracts.node_specs import NODE_SPECS
from Factory.contracts.registry import RUNTIME_REGISTRY

# 🌟 核心动作：导入业务节点文件，触发 @register_node 自动注册！
import Factory.nodes.anchors
import Factory.nodes.basic_assessment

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
    code: str = "600272"  # 🌟 增加 code 字段，供 API 后台取数

@router.post("/api/dag/execute")
async def execute_dag_api(req: DagRequest):
    try:
        # 1. 准备初始上下文（后台静默取数，不在画布展示）
        code = req.code
        sql = f"SELECT 日期, 开盘, 最高, 最低, 收盘, 成交量, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 180"
        df = db.query(sql, as_df=True)
        
        if df.empty:
            raise ValueError(f"❌ 找不到股票 {code} 的数据")

        # 2. 初始化 Context，把 df 和 code 提前塞进去
        initial_context = {
            "code": code,
            "df": df.reset_index(drop=True)
        }

        # 3. 组装 DAG 图
        dag_graph = {
            "nodes": [n.model_dump() for n in req.nodes],
            "edges": [e.model_dump() for e in req.edges]
        }
        
        # 4. 执行 DAG，传入初始上下文
        final_context = execute_dag(dag_graph, RUNTIME_REGISTRY, initial_context)
        
        # 为了前端显示干净，把巨大的 df 替换为长度提示
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"
            
        return {"status": "success", "msg": "DAG 执行成功", "context": final_context}
    except Exception as e:
        return {"status": "error", "msg": str(e)}