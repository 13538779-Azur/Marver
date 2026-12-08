# -*- coding: utf-8 -*-
"""api_read_source.py —— 读表域出口

role: 把业务表整行读出来（日线 / 全市场代码），只转发参数
not_do: 不拼接、不算指标、不落盘、不判业务
surface: GET /api/market/rows；GET /api/market/codes
debt: 无分页，按 code + 日期闭区间一次取全，范围由调用方控制
"""
from fastapi import APIRouter

from infra.support.domain import table_request

router = APIRouter()


@router.get("/api/market/rows")
async def market_rows(code: str, start: str = "", end: str = ""):
    try:
        return {"status": "success", "data": table_request.fetch_rows(code, start, end)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/market/codes")
async def market_codes():
    try:
        return {"status": "success", "data": table_request.fetch_codes()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
