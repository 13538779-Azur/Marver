# -*- coding: utf-8 -*-

"""api_git.py —— git 域出口

role: 读提交日志、执行提交
not_do: git 命令实现(infra.support.git_executor 与 asset_rebuild 的业务壳)
surface: GET /api/git/log；POST /api/git/execute
debt: 业务壳寄生 support.assets
"""

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.assets.asset_rebuild import execute_git_logic, get_git_logs_data
from infra.support.git_executor import get_worktree_diff

router = APIRouter()


class GitExecuteRequest(BaseModel):
    last_hash: str = ""
    message: str = ""


@router.get("/api/git/log")
async def read_git_logs(last_hash: str = ""):
    try:
        return {"status": "success", "data": get_git_logs_data(last_hash)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/git/diff")
async def read_worktree_diff():
    try:
        return {"status": "success", "data": get_worktree_diff()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/git/execute")
async def execute_git_commit(req: GitExecuteRequest):
    try:
        return {"status": "success", "data": execute_git_logic(req.last_hash, req.message)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
