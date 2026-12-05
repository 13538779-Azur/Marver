# -*- coding: utf-8 -*-
"""api_stock.py —— 股票池域：分组池与单只股票"""
from typing import List

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.tools import store_local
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
        
