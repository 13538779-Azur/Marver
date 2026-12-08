# -*- coding: utf-8 -*-

"""api_local.py —— 本地读写域出口（过渡件）

role: 股票池的本地存/取；不碰任何业务表
not_do: 池的落盘结构(processing.stock_input)、业务表读取
surface: POST|GET /api/stock_input/pool；POST|GET /api/stock_input；DELETE /api/stock_input/{code}
debt: store_local 仍在本层直接调用；本地数据全部进表后本文件整体删除
"""
from typing import List

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.domain import store_domains as store_local
from processing import stock_input

router = APIRouter()


class StockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""


# ═══ 3. 股票池 ═══
class PoolRequest(BaseModel):
    name: str = "group"
    codes: List[str] = []


@router.post("/api/stock_input/pool")
async def save_pool_api(payload: PoolRequest):
    try:
        return {"status": "success", "data": store_local.save_pool(payload.name, payload.codes)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/stock_input/pool")
async def load_pool_api(name: str = "group"):
    try:
        return {"status": "success", "data": store_local.load_pool(name)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/stock_input")
async def add_stock_api(payload: StockRequest):
    try:
        return {"status": "success", "data": stock_input.add_stock(
            payload.code, payload.name, payload.tag, payload.note)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/stock_input")
async def list_stocks_api(tag: str = None):
    try:
        return {"status": "success", "data": stock_input.list_stocks(tag)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.delete("/api/stock_input/{code}")
async def remove_stock_api(code: str, tag: str = "default"):
    try:
        return {"status": "success", "data": stock_input.remove_stock(code, tag)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
        
