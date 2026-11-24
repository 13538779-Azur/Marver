# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel
from typing import List, Dict, Any
import json
import importlib

from infra.core import db
from processing.runner import run
from processing import workflow, feed
from processing.params import params_of_func
from processing import stock_pool

# 函数名 → 函数对象：从新契约体系装配（磁盘 .py 是唯一事实，不再扫描老包）
def load_all_functions():
    from infra.contracts.registry import build
    registry = {}
    for node in build()["nodes"]:
        mod = importlib.import_module(node["path"][:-3].replace("/", "."))
        fn = getattr(mod, node["func"], None)
        if fn is None:
            print(f"⚠️ {node['path']} 里取不到 {node['func']}")
            continue
        registry[node["func"]] = fn
    return registry

ALL_REGISTRY = load_all_functions()

router = APIRouter()

# ==========================================
# 1. 数据模型定义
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
    code: str = "600272"

# ==========================================
# 2. 执行 API
# ==========================================
@router.post("/api/dag/execute")
async def execute_dag_api(req: DagRequest):
    try:
        # 1. 准备初始上下文
        code = req.code
        df = feed.fetch_df(code)
        initial_context = {"code": code, "df": df}

        # 2. 组装执行计划
        # 3. 直接使用动态加载的物理函数注册表
        flat_registry = ALL_REGISTRY
                
        # 4. 执行 DAG
        plan = workflow.build_plan([n.model_dump() for n in req.nodes], [e.model_dump() for e in req.edges])
        result = run(plan, flat_registry, initial_context, params_of=params_of_func)
        final_context = result["context"]
        trace = result["trace"]
        
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"
            
        return jsonable_encoder({"status": "success", "msg": "DAG 执行成功", "trace": trace, "context": final_context})
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/work_orders")
async def get_work_orders_compat():
    """兼容旧版前端的请求，返回空列表"""
    return {"status": "success", "data": []}

# ==========================================
# 3. 案例池
# ==========================================
class CaseStockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""

@router.post("/api/case_stocks")
async def add_case(payload: CaseStockRequest):
    try:
        stock_pool.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/case_stocks")
async def list_cases(tag: str = None):
    try:
        df = stock_pool.list_case_stocks(tag)
        return {"status": "success", "data": [] if df is None else df.to_dict("records")}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    try:
        stock_pool.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
