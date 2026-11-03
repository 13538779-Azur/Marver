# -*- coding: utf-8 -*-
"""case_stocks.py —— 案例池 API"""
from fastapi import APIRouter
from pydantic import BaseModel

from Infra.core import temp

router = APIRouter()


class CaseStockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""


@router.post("/api/case_stocks")
async def add_case(payload: CaseStockRequest):
    try:
        temp.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/case_stocks")
async def list_cases(tag: str = None):
    try:
        df = temp.list_case_stocks(tag)
        if df is None:
            return {"status": "success", "data": []}
        return {"status": "success", "data": df.to_dict("records")}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    try:
        temp.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}