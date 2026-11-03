# -*- coding: utf-8 -*-
"""work_orders.py —— 工作单 API"""
from fastapi import APIRouter

from Factory.pipeline.work_order import list_work_orders, get_work_order_params, save_work_order

router = APIRouter()


@router.get("/api/work_orders")
async def get_work_orders():
    try:
        return {"status": "success", "data": list_work_orders()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/work_orders/{name}")
async def get_work_order_detail(name: str):
    try:
        params = get_work_order_params(name)
        if params is None:
            return {"status": "error", "msg": "工作单不存在"}
        return {"status": "success", "params": params}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/work_orders")
async def save_work_order_route(payload: dict):
    try:
        name = payload.get("order_name", "").strip()
        if not name:
            return {"status": "error", "msg": "工作单名称不能为空"}

        result = save_work_order(name, payload)
        return {"status": "success", **result}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "msg": str(e)}