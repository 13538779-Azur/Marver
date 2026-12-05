# -*- coding: utf-8 -*-

"""api_git.py —— git 域出口

role: 读提交日志、执行提交
not_do: git 命令实现与看板快照（git_executor 管命令，看板体系待退场）
surface: GET /api/git/log；POST /api/git/execute
debt: 无
"""

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.git_executor import commit_all, get_recent_logs, get_worktree_diff

router = APIRouter()


class GitExecuteRequest(BaseModel):
    last_hash: str = ""
    message: str = ""


@router.get("/api/git/log")
async def read_git_logs(last_hash: str = ""):
    try:
        return {"status": "success", "data": get_recent_logs(last_hash)}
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
        new_hash = commit_all(req.message or "auto commit")
        return {"status": "success",
                "data": {"hash": new_hash, "logs": get_recent_logs(req.last_hash)}}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
