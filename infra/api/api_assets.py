# -*- coding: utf-8 -*-
"""infra/api/api_assets.py —— 资产域全部接口（扫描 / 树 / 节点 / 看板 / 红绿灯 / git）

原 api_asset_rebuild.py 的三组职责合回一份文件，防止"改一处散三处"。
路径与前端 frontend/src/services/serviceAssetRebuild.ts 完全一致。

  GET  /api/assets/scan                    扫描算法资产
  POST /api/assets/export-plan             导出资产计划
  GET  /api/assets/architect               架构树数据
  GET  /api/task-board                     读看板
  POST /api/task-board                     改看板
  POST /api/task-board/set-current-task    设当前任务
  GET  /api/assets/tasks                   读红绿灯
  POST /api/assets/tasks                   改红绿灯（action / path / node）
  GET  /api/git/log                        最近提交
  POST /api/git/execute                    按 last_hash 之后提交
  GET  /api/assets/nodes                   可进 DAG 的算子（唯一来源 registry）
"""
from fastapi import APIRouter, Body
from pydantic import BaseModel

from infra.support.assets.asset_rebuild import (
    scan_assets,
    get_architect_tree_data,
    get_latest_snapshot,
    update_board_logic,
    set_current_task_logic,
    update_task_state_logic,
    get_git_logs_data,
    execute_git_logic,
)
from infra.support.assets.asset_plan_writer import write_asset_plan

router = APIRouter()


# ═══ 1. 扫描 / 导出计划 / 架构树 ═══
class AssetItem(BaseModel):
    category: str
    file: str
    func: str


class ExportPlanRequest(BaseModel):
    items: list[AssetItem]


@router.get("/api/assets/scan")
async def scan_calculator_assets():
    try:
        return {"status": "success", "tree": get_architect_tree_data(refresh=True)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/assets/export-plan")
async def export_asset_plan(req: ExportPlanRequest):
    try:
        items = [i.model_dump() for i in req.items]
        return {"status": "success", "path": write_asset_plan(items), "count": len(items)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/assets/architect")
async def get_architect_tree():
    try:
        tree = get_architect_tree_data()
        return {"status": "success", "tree": tree} if tree else {"status": "empty", "msg": "尚未扫描，点右上刷新开始"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


# ═══ 2. 任务看板 / 红绿灯 ═══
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


# ═══ 3. git ═══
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


# ═══ 4. 节点库（唯一来源：registry） ═══
def _param_schema(params: dict) -> list:
    """contract.params → [{key, type, default, desc}]"""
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
                    "key": str(n["file"]).rsplit(".py", 1)[0],
                    "display_name": n["contract"]["display_name"],
                    "label": n["contract"]["display_name"],
                    "slot": n["slot"],
                    "path": n["path"],
                    "schema": _param_schema(n["contract"]["params"]),
                    "schema_aux": _param_schema(n["contract"].get("params_aux") or {}),
                    "emit": n["contract"]["emit"],
                    "emit_aux": n["contract"].get("emit_aux") or [],
                    "depend_on": n["contract"].get("depend_on") or [],
                    "reads": n["contract"].get("reads") or [],
                }
                for n in nodes
            ],
        }
    except Exception as e:
        return {"status": "error", "msg": str(e)}
