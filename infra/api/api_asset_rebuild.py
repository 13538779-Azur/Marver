# -*- coding: utf-8 -*-
"""api_asset_rebuild.py —— 资产扫描与重构任务统一接口"""
from fastapi import APIRouter, Body
from pydantic import BaseModel

# 👈 全部从 support 层引入，API 绝对不碰 core
from factory.asset_rebuild.asset_rebuild import (
    scan_assets,
    get_architect_tree_data,
    get_latest_snapshot,
    save_snapshot,
    update_board_logic,
    set_current_task_logic,
    update_task_state_logic,
    get_git_logs_data,
    execute_git_logic
)
from factory.asset_rebuild.asset_plan_writer import write_asset_plan
from infra.support.state_light_logic import StateLightLogic

router = APIRouter()

# ================== 资产扫描接口 ==================
class AssetItem(BaseModel):
    category: str
    file: str
    func: str

class ExportPlanRequest(BaseModel):
    items: list[AssetItem]

@router.get("/api/assets/scan")
async def scan_calculator_assets():
    try:
        return {"status": "success", "assets": scan_assets()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/assets/export-plan")
async def export_asset_plan(req: ExportPlanRequest):
    try:
        items = [i.model_dump() for i in req.items]
        path = write_asset_plan(items)
        return {"status": "success", "path": path, "count": len(items)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/assets/architect")
async def get_architect_tree():
    try:
        return {"status": "success", "tree": get_architect_tree_data()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ================== 任务看板接口 ==================
@router.get("/api/task-board")
async def read_board():
    try:
        snapshot = get_latest_snapshot()
        return {"status": "success", "data": snapshot.get("board", {})}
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

# ================== 红绿灯状态接口 ==================
@router.get("/api/assets/tasks")
async def read_active_tasks():
    try:
        snapshot = get_latest_snapshot()
        return {"status": "success", "data": snapshot.get("active_tasks", {})}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
        
@router.post("/api/assets/tasks")
async def update_active_tasks(
    action: str = Body(..., embed=True),
    path: str = Body(..., embed=True),
    node: dict = Body(None, embed=True)
):
    try:
        # 直接调用 asset_rebuild 里的调度器
        new_tasks = update_task_state_logic(action, path, node)
        return {"status": "success", "data": new_tasks}
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
                
        # 👈 增加落盘保存
        board = snapshot.get("board", {})
        save_snapshot(board, new_tasks)
        
        return {"status": "success", "data": new_tasks}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ================== Git 记录接口 ==================
class GitExecuteRequest(BaseModel):
    last_hash: str = ""

@router.get("/api/git/log")
async def read_git_logs(last_hash: str = ""):
    try:
        return {"status": "success", "data": get_git_logs_data(last_hash)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/git/execute")
async def execute_git_commit(req: GitExecuteRequest):
    try:
        return {"status": "success", "data": execute_git_logic(req.last_hash)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}