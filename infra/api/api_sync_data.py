# -*- coding: utf-8 -*-

"""api_sync_data.py —— 数据与基础信息域出口

role: 同步任务跑/停/状态；股票基础信息(code→name)；最新交易日
not_do: 同步实现与任务表(sync_data.task_runner)、库表结构(infra.core.db)
surface: POST /api/sync/run、/api/sync/stop；GET /api/sync/status/{task_id}、/api/stock_name/{code}、/api/latest_date
debt: stock_name/latest_date 直接 db.query
"""
from fastapi import APIRouter, BackgroundTasks

from infra.core import db
from infra.support.task_control import request_stop
from sync_data.task_runner import TASKS_DB, enqueue, run_sync_task

router = APIRouter()


# ===== 1. 数据同步 =====
@router.post("/api/sync/run")
async def trigger_sync(background_tasks: BackgroundTasks, mode: str = "all"):
    task_id = enqueue(mode)
    background_tasks.add_task(run_sync_task, task_id, mode)
    return {"status": "success", "task_id": task_id}


@router.post("/api/sync/stop")
async def stop_sync():
    """停止当前正在执行的同步任务"""
    request_stop()
    return {"status": "success", "msg": "已发送停止指令"}


@router.get("/api/sync/status/{task_id}")
async def get_sync_status(task_id: str):
    return TASKS_DB.get(task_id, {"status": "error", "msg": "任务不存在"})


# ===== 2. 股票基础信息 =====
@router.get("/api/stock_name/{code}")
async def get_stock_name(code: str):
    try:
        res = db.query("SELECT name FROM 概要 WHERE pcode = %s LIMIT 1", (code,))
        if res:
            return {"status": "success", "name": res[0]['name']}
        return {"status": "error", "msg": "未找到股票"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/latest_date")
async def get_latest_date():
    try:
        res = db.query("SELECT MAX(date) AS max_date FROM User_daily")
        if res and res[0]['max_date']:
            return {"status": "success", "date": str(res[0]['max_date'])}
        return {"status": "error", "msg": "数据库为空"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
