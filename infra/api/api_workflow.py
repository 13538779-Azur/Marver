# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel
from typing import List, Dict, Any
import json
import importlib
import pkgutil
import calculators

from infra.core import db
from factory.common.dag_engine import execute_dag
from factory.process import executor

# 🌟 动态扫描 calculators 物理目录，加载所有带 _ 前缀的算子
def load_all_calculators():
    registry = {}
    for loader, module_name, is_pkg in pkgutil.walk_packages(calculators.__path__, calculators.__name__ + '.'):
        try:
            module = importlib.import_module(module_name)
            for attr_name in dir(module):
                if attr_name.startswith('_') and callable(getattr(module, attr_name)):
                    registry[attr_name] = getattr(module, attr_name)
        except Exception as e:
            print(f"加载模块 {module_name} 失败: {e}")
    return registry

ALL_REGISTRY = load_all_calculators()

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
        
        # 3. 直接使用动态加载的物理函数注册表
        flat_registry = ALL_REGISTRY
                
        # 4. 执行 DAG
        result = execute_dag(dag_graph, flat_registry, initial_context)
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
        executor.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/case_stocks")
async def list_cases(tag: str = None):
    try:
        df = executor.list_case_stocks(tag)
        return {"status": "success", "data": [] if df is None else df.to_dict("records")}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    try:
        executor.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
