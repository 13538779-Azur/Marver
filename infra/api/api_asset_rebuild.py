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
        board = data
        
        # 存储任务时，自动拉取当前 HEAD 作为标记点
        from infra.support.git_executor import get_current_hash
        current_hash = get_current_hash()
        if current_hash and "current_task" in board and board["current_task"]:
            board["current_task"]["mark_git"] = current_hash
            
        snapshot["board"] = board
        save_snapshot(board, snapshot.get("active_tasks", {}))
        return {"status": "success", "data": board}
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

# ================== 设定当前任务接口 ==================
@router.post("/api/task-board/set-current-task")
async def set_current_task(line_content: str = Body(..., embed=True)):
    try:
        snapshot = get_latest_snapshot()
        board = snapshot.get("board", {})
        
        # 1. 清理所有已有的 ▶️ 标记
        plan_spec = board.get("plan_spec", "")
        lines = plan_spec.split("\n")
        lines = [line.replace("▶️ ", "", 1).lstrip("▶️") for line in lines]
        
        # 2. 给包含该内容的行加上 ▶️
        target_idx = -1
        for i, line in enumerate(lines):
            if line_content in line:
                target_idx = i
                break
                
        if target_idx == -1:
            return {"status": "error", "msg": "未找到包含该内容的行"}

        lines[target_idx] = f"▶️ {lines[target_idx].lstrip()}"
        new_plan_spec = "\n".join(lines)
        
        # 3. 更新 current_task
        board["plan_spec"] = new_plan_spec
        board["current_task"] = {
            "title": line_content.strip(),
            "intent": "",
            "start_git": board.get("last_git", "")
        }
        
        snapshot["board"] = board
        save_snapshot(snapshot.get("board", {}), snapshot.get("active_tasks", {}))
        
        return {"status": "success", "data": board}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ================== Git 记录接口 ==================
from infra.support.git_executor import get_recent_logs, commit_all, get_current_hash
from pydantic import BaseModel

class GitExecuteRequest(BaseModel):
    message: str = "auto commit"

@router.get("/api/git/log")
async def read_git_logs():
    """读取最近的 git 记录"""
    try:
        return {"status": "success", "data": get_recent_logs()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/git/execute")
async def execute_git_commit(req: GitExecuteRequest):
    """执行 Git 提交，并更新 JSON 里的 mark_git"""
    try:
        # 1. 执行 Commit
        new_hash = commit_all(req.message)
        
        # 2. 更新 JSON，打上标记
        snapshot = get_latest_snapshot()
        board = snapshot.get("board", {})
        
        # 把 mark_git 塞进当前的 current_task 里
        if "current_task" in board and board["current_task"]:
            board["current_task"]["mark_git"] = new_hash
            
        # 顺便把 last_git 更新
        board["last_git"] = new_hash
        
        snapshot["board"] = board
        save_snapshot(board, snapshot.get("active_tasks", {}))
        
        return {"status": "success", "data": {"hash": new_hash}}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ================== Git 接口（增量拉取 & 手动提交） ==================
from infra.support.git_executor import get_recent_logs, commit_all, get_current_hash
from pydantic import BaseModel

class GitExecuteRequest(BaseModel):
    last_hash: str = ""

@router.get("/api/git/log")
async def read_git_logs(last_hash: str = ""):
    """只读接口：拉取 git 记录（可传 last_hash 做增量拉取）"""
    try:
        return {"status": "success", "data": get_recent_logs(last_hash)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/git/execute")
async def execute_git_commit(req: GitExecuteRequest):
    """前端手动触发 Git 提交，并返回增量记录"""
    try:
        # 1. 执行 Commit
        new_hash = commit_all("auto commit")
        
        # 2. 更新 JSON，打上标记
        snapshot = get_latest_snapshot()
        board = snapshot.get("board", {})
        
        if "current_task" in board and board["current_task"]:
            board["current_task"]["mark_git"] = new_hash
            
        board["last_git"] = new_hash
        snapshot["board"] = board
        save_snapshot(board, snapshot.get("active_tasks", {}))
        
        # 3. 根据前端传入的 last_hash 拉取增量记录
        new_logs = get_recent_logs(req.last_hash)
        
        return {"status": "success", "data": {"hash": new_hash, "logs": new_logs}}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
