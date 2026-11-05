# -*- coding: utf-8 -*-
"""Infra/api/api_workflow.py —— 流程编排与执行域"""
from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any

from Infra.core import db
from Factory.dag.engine import execute_dag
from Factory.dag.registry import OPERATOR_REGISTRY # 引入真实的注册表
from Infra.core.paths import DATA_DIR

router = APIRouter()

# ... (前面 DAG 执行和契约的代码保持不变) ...

# ==========================================
# 临时的基础节点包装（为了演示，后续逐步替换为 Factory/nodes 里的真实算子）
# ==========================================
def fetch_data(context, params):
    code = params.get("code", "600272")
    sql = f"SELECT 日期, 收盘 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC LIMIT 100"
    df = db.query(sql, as_df=True)
    if df.empty: raise ValueError(f"找不到 {code} 的数据")
    return {"df": df.reset_index(drop=True)}

NODE_REGISTRY = {
    "fetch_data": fetch_data,
    "find_d0": OPERATOR_REGISTRY.get("calc_find_d0x"), # 尝试从注册表拿真实算子
    "find_d5": OPERATOR_REGISTRY.get("calc_find_d5"),
    "calc_return": OPERATOR_REGISTRY.get("calc_cum_return"),
}