# -*- coding: utf-8 -*-
"""api_asset_rebuild.py —— 资产扫描与重构任务统一接口"""
from fastapi import APIRouter, Body
from pydantic import BaseModel

# 👈 全部从 support 层引入，API 绝对不碰 core
from infra.support.assets.asset_rebuild import (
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
from infra.support.assets.asset_plan_writer import write_asset_plan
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

# ==================== 节点库（唯一来源：registry） ====================
def _param_schema(params: dict) -> list:
    """contract.params → 前端可渲染的 [{key, type, default, desc}]
    值写字符串 = 纯说明；写 dict = 带类型与默认值"""
    out = []
    for k, v in (params or {}).items():
        if isinstance(v, dict):
            out.append({"key": k, "type": v.get("type", "text"),
                        "default": v.get("default"), "desc": v.get("desc", "")})
        else:
            out.append({"key": k, "type": "text", "default": None, "desc": str(v)})
    return out


@router.get("/api/assets/nodes")
async def get_assets_nodes():
    """可进 DAG 的算子清单：只认 registry 里 is_node=True 的"""
    try:
        from infra.contracts.registry import build
        nodes = [n for n in build()["nodes"] if n["is_node"]]
        return {
            "status": "success",
            "nodes": [
                {
                    "key": n["func"],
                    "display_name": n["contract"]["display_name"],
                    "label": n["contract"]["display_name"],
                    "slot": n["slot"],
                    "path": n["path"],
                    "schema": _param_schema(n["contract"]["params"]),
                    "emit": n["contract"]["emit"],
                    "depend_on": n["contract"]["depend_on"],
                }
                for n in nodes
            ],
        }
    except Exception as e:
        return {"status": "error", "msg": str(e)}
