# -*- coding: utf-8 -*-
"""api_git.py —— git 域：最近提交与按 hash 之后提交"""

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.assets.asset_rebuild import execute_git_logic, get_git_logs_data

router = APIRouter()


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
