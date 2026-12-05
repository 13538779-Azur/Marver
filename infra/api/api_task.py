# -*- coding: utf-8 -*-
"""api_task.py —— 任务看板与红绿灯（重构看板用）

  GET  /api/task-board                    读看板
  POST /api/task-board                    改看板
  POST /api/task-board/set-current-task   设当前任务
  GET  /api/assets/tasks                  读红绿灯
  POST /api/assets/tasks                  改红绿灯（action / path / node）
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
