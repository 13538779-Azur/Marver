# -*- coding: utf-8 -*-
"""api_rebuild_task.py —— 重构任务看板与红绿灯状态接口"""
from fastapi import APIRouter, Body
from infra.support.rebuild_snapshot import get_latest_snapshot, save_snapshot

router = APIRouter()

# ================== 任务看板接口 ==================
@router.get("/api/task-board")
async def read_board():
    """获取看板数据"""
    snapshot = get_latest_snapshot()
    return {"status": "success", "data": snapshot.get("board", {})}

@router.post("/api/task-board")
async def update_board(data: dict = Body(...)):
    """更新看板数据，并生成新快照"""
    try:
        snapshot = get_latest_snapshot()
        snapshot["board"] = data
        save_snapshot(snapshot.get("board", {}), snapshot.get("active_tasks", {}))
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ================== 红绿灯状态接口 ==================
@router.get("/api/assets/tasks")
async def read_active_tasks():
    """获取当前的红绿灯状态"""
    snapshot = get_latest_snapshot()
    return {"status": "success", "data": snapshot.get("active_tasks", {})}

@router.post("/api/assets/tasks")
async def update_active_tasks(data: dict = Body(...)):
    """更新红绿灯状态，并生成新快照"""
    try:
        snapshot = get_latest_snapshot()
        snapshot["active_tasks"] = data
        save_snapshot(snapshot.get("board", {}), snapshot.get("active_tasks", {}))
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}