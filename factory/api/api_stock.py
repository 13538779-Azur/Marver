# -*- coding: utf-8 -*-
"""stock.py —— 股票基础信息 API"""
from fastapi import APIRouter

from Infra.core import db

router = APIRouter()


@router.get("/api/stock_name/{code}")
async def get_stock_name(code: str):
    try:
        res = db.query("SELECT name FROM User_base WHERE code = %s LIMIT 1", (code,))
        if res:
            return {"status": "success", "name": res[0][0]}
        return {"status": "error", "msg": "未找到股票"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/latest_date")
async def get_latest_date():
    try:
        res = db.query("SELECT MAX(日期) FROM User_daily")
        if res and res[0][0]:
            return {"status": "success", "date": str(res[0][0])}
        return {"status": "error", "msg": "数据库为空"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}