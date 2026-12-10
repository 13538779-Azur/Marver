# -*- coding: utf-8 -*-

"""api_runner.py —— 运行(runner)域出口

role: DAG 执行、最近一次运行结果、运行进度
not_do: 执行体(run_dag / processing.runner)、计划校验、工单文件结构
surface: POST /api/workflow/run；GET /api/workflow/run/latest、/api/workflow/run/progress
debt: 路径仍挂 /api/workflow 前缀，未随域改名
"""
from typing import Any, Dict, List

from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict

from processing.runner import run_dag
from infra.support.domain import run_request


router = APIRouter()


class NodeModel(BaseModel):
    model_config = ConfigDict(extra="allow")   # 保留前端 position / data
    id: str
    type: str
    params: Dict[str, Any] = {}

class EdgeModel(BaseModel):
    source: str
    target: str

class DagRequest(BaseModel):
    nodes: List[NodeModel]
    edges: List[EdgeModel]
    code: str = "000002"
    work_plan: str = ""
    universe: str = "single"
    run_id: str = ""


@router.post("/api/workflow/run")
async def execute_dag_api(req: DagRequest):
    out = run_dag(
        [n.model_dump() for n in req.nodes],
        [e.model_dump() for e in req.edges],
        work_plan=(req.work_plan or "").strip(),
        universe=req.universe or "single",
        code=req.code or "",
        run_id=(req.run_id or "").strip(),
    )
    return jsonable_encoder(out)


@router.get("/api/workflow/run/latest")
async def load_latest_run(run_id: str = ""):
    """最近一次运行结果（默认全库最新一批），前端首屏恢复用。"""
    body = run_request.load_run_latest(run_id or None)
    if not body:
        return {"status": "error", "msg": "还没有运行记录"}
    return {"status": "success", **body}


@router.get("/api/workflow/run/progress")
async def load_run_progress(run_id: str = ""):
    """某次 run 的逐步行进轨迹；run 进行中也可读。"""
    if not run_id:
        return {"status": "error", "msg": "缺少 run_id"}
    return {"status": "success", "lines": run_request.load_progress(run_id)}


@router.get("/api/workflow/run/progress/latest")
async def load_latest_progress():
    """最近一次 run 的进度行；前端在 await 运行期间轮询它。"""
    return {"status": "success", **run_request.latest_progress()}
