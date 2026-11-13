# -*- coding: utf-8 -*-
"""api_task_board.py —— 任务看板接口"""
from fastapi import APIRouter, Body
from infra.support.task_board import get_board, save_board

router = APIRouter()

@router.get("/api/task-board")
async def read_board():
    """获取看板数据"""
    return {"status": "success", "data": get_board()}

@router.post("/api/task-board")
async def update_board(data: dict = Body(...)):
    """覆盖更新看板数据（前端传整个JSON回来）"""
    try:
        save_board(data)
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}