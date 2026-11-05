# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any
import json

from Infra.core import db
from Factory.dag.engine import execute_dag
from Factory.contracts.registry import RUNTIME_REGISTRY

# 🌟 核心动作：导入业务节点文件，触发 @register_node 自动注册！
import Factory.nodes.anchors
import Factory.nodes.basic_assessment

router = APIRouter()

# ==========================================
# 1. 数据模型定义 (刚才漏掉的部分)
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
    code: str = "600272"  # 默认值，前端也可以传

# ==========================================
# 2. 契约 API (从数据库读取)
# ==========================================
@router.get("/api/dag/contracts")
async def get_contracts():
    """从数据库 node_catalog 读取所有可用节点的契约"""
    try:
        sql = "SELECT node_type, node_id, name, category, inputs, outputs, params FROM node_catalog ORDER BY category, node_type"
        rows = db.query(sql)
        
        data = []
        for r in rows:
            inputs_val = json.loads(r['inputs']) if isinstance(r['inputs'], str) else r['inputs']
            outputs_val = json.loads(r['outputs']) if isinstance(r['outputs'], str) else r['outputs']
            params_val = json.loads(r['params']) if isinstance(r['params'], str) else r['params']
            
            data.append({
                "type": r['node_type'],
                "node_id": r['node_id'],
                "name": r['name'],
                "category": r['category'],
                "inputs": inputs_val,
                "outputs": outputs_val,
                "params": params_val
            })
            
        return {"status": "success", "data": data}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ==========================================
# 3. 执行 API
# ==========================================
@router.post("/api/dag/execute")
async def execute_dag_api(req: DagRequest):
    try:
        # 1. 准备初始上下文
        code = req.code
        sql = f"SELECT 日期, 开盘, 最高, 最低, 收盘, 成交量, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 180"
        df = db.query(sql, as_df=True)
        
        if df.empty:
            raise ValueError(f"❌ 找不到股票 {code} 的数据")

        initial_context = {
            "code": code,
            "df": df.reset_index(drop=True)
        }

        # 2. 组装 DAG 图
        dag_graph = {
            "nodes": [n.model_dump() for n in req.nodes],
            "edges": [e.model_dump() for e in req.edges]
        }
        
        # 3. 执行 DAG
        final_context = execute_dag(dag_graph, RUNTIME_REGISTRY, initial_context)
        
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"
            
        return {"status": "success", "msg": "DAG 执行成功", "context": final_context}
    except Exception as e:
        return {"status": "error", "msg": str(e)}