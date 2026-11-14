# -*- coding: utf-8 -*-
"""api_rebuild_task.py —— 重构任务看板与红绿灯状态接口"""
from fastapi import APIRouter, Body
from infra.support.rebuild_snapshot import get_latest_snapshot, save_snapshot
from infra.support.asset_state_machine import AssetTrafficLogic

router = APIRouter()

# ================== 任务看板接口 ==================
@router.get("/api/task-board")
async def read_board():
    snapshot = get_latest_snapshot()
    return {"status": "success", "data": snapshot.get("board", {})}

@router.post("/api/task-board")
async def update_board(data: dict = Body(...)):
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
    snapshot = get_latest_snapshot()
    return {"status": "success", "data": snapshot.get("active_tasks", {})}

@router.post("/api/assets/tasks")
async def update_active_tasks(
    action: str = Body(..., embed=True),
    path: str = Body(..., embed=True),
    node: dict = Body(None, embed=True) # 文件夹操作时传树节点
):
    """更新红绿灯状态（走后端状态机）"""
    try:
        snapshot = get_latest_snapshot()
        current_tasks = snapshot.get("active_tasks", {})
        
        # 调用状态机
        new_tasks = AssetTrafficLogic.process_action(current_tasks, path, action, node)
        
        if new_tasks is None:
             return {"status": "error", "msg": "动作在当前状态下不被允许"}

        # 保存快照
        save_snapshot(snapshot.get("board", {}), new_tasks)
        return {"status": "success", "data": new_tasks}
    except Exception as e:
        return {"status": "error", "msg": str(e)}