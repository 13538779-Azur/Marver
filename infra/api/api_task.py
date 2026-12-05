# -*- coding: utf-8 -*-

"""api_task.py —— 看板域出口

role: 任务板读写、设当前任务、资产页活跃任务读写
not_do: 快照落盘与业务逻辑(现寄生 infra.support.assets.asset_rebuild)
surface: GET|POST /api/task-board；POST /api/task-board/set-current-task；GET|POST /api/assets/tasks
debt: /api/assets/tasks 前缀属资产域；看板体系待退场(让位树节点 status)
"""
from fastapi import APIRouter, Body

from infra.support.assets.asset_rebuild import (
    get_latest_snapshot,
    set_current_task_logic,
    update_board_logic,
    update_task_state_logic,
)

router = APIRouter()


@router.get("/api/task-board")
async def read_board():
    try:
        return {"status": "success", "data": get_latest_snapshot().get("board", {})}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/task-board")
async def update_board(data: dict = Body(...)):
    try:
        return {"status": "success", "data": update_board_logic(data)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/task-board/set-current-task")
async def set_current_task(line_content: str = Body(..., embed=True)):
    try:
        return {"status": "success", "data": set_current_task_logic(line_content)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/assets/tasks")
async def read_active_tasks():
    try:
        return {"status": "success", "data": get_latest_snapshot().get("active_tasks", {})}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/assets/tasks")
async def update_active_tasks(
    action: str = Body(..., embed=True),
    path: str = Body(..., embed=True),
    node: dict = Body(None, embed=True),
):
    try:
        return {"status": "success", "data": update_task_state_logic(action, path, node)}
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
