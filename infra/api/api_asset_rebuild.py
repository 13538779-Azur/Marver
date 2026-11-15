# -*- coding: utf-8 -*-
"""api_asset_rebuild.py —— 资产扫描与重构任务统一接口"""
import json
from fastapi import APIRouter, Body
from pydantic import BaseModel
from infra.support.asset_rebuild import (
    scan_assets, generate_architect_tree,
    get_latest_snapshot, save_snapshot
)
from infra.support.asset_plan_writer import write_asset_plan
from infra.support.asset_state_machine import AssetTrafficLogic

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
        path = generate_architect_tree()
        with open(path, "r", encoding="utf-8") as f:
            tree_data = json.load(f)
        return {"status": "success", "tree": tree_data}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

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
    node: dict = Body(None, embed=True)
):
    try:
        snapshot = get_latest_snapshot()
        current_tasks = snapshot.get("active_tasks", {})
        new_tasks = AssetTrafficLogic.process_action(current_tasks, path, action, node)
        if new_tasks is None:
             return {"status": "error", "msg": "动作在当前状态下不被允许"}
        save_snapshot(snapshot.get("board", {}), new_tasks)
        return {"status": "success", "data": new_tasks}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
