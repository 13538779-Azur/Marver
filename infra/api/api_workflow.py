# -*- coding: utf-8 -*-

"""api_workflow.py —— 编排(workflow)域出口

role: DAG 执行、图纸静态校验、工单保存/列表/加载；收请求转调 processing.workflow
not_do: 执行体(run_dag)、计划校验(plan_check)、工单文件结构
surface: POST /api/workflow/run、/check、/save；GET /plans、/plan/latest、/plan/{name}；DELETE /plans/{name}
debt: 落盘经 plan_request / run_request，本层只做协议出口
"""
from typing import Any, Dict, List

from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict

from infra.support.domain import table_request
from processing import workflow
from infra.support.domain import plan_request
from infra.support.domain import run_request
from processing.workflow import REGISTRY, META, last_file


router = APIRouter()


# ═══ 数据模型 ═══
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

class PlanSaveRequest(BaseModel):
    nodes: List[NodeModel]
    edges: List[EdgeModel]
    name: str = ""
    description: str = ""


# ═══ 1. 执行 ═══
@router.post("/api/workflow/run")
async def execute_dag_api(req: DagRequest):
    out = workflow.run_dag(
        [n.model_dump() for n in req.nodes],
        [e.model_dump() for e in req.edges],
        work_plan=(req.work_plan or "").strip(),
        universe=req.universe or "single",
        code=req.code or "",
    )
    return jsonable_encoder(out)


# ═══ 2. 静态校验（不跑数据） ═══
class CheckRequest(BaseModel):
    nodes: List[NodeModel]
    edges: List[EdgeModel]


@router.post("/api/workflow/check")
async def check_workflow_api(req: CheckRequest):
    try:
        nodes = [n.model_dump() for n in req.nodes]
        edges = [e.model_dump() for e in req.edges]
        return {"status": "success",
                **workflow.check_plan(nodes, edges, META, params_of=table_request.params_of_func)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}



# ═══ 3. 工单保存 / 列表 ═══

@router.post("/api/workflow/save")
async def save_plan_api(req: PlanSaveRequest):
    try:
        nodes = [n.model_dump() for n in req.nodes]
        edges = [e.model_dump() for e in req.edges]
        plan = workflow.build_plan(nodes, edges)
        r = plan_request.save_plan(
            payload={"nodes": nodes, "edges": edges, "plan": plan},
            name=req.name, last_file=last_file(nodes),
            description=req.description,
        )
        return {"status": "success",
                "work_plan": r["work_plan"], "work_plan_stamp": r["work_plan_stamp"],
                "plan_name": r["plan_name"], "path": r["path"]}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/plans")
async def list_plans_api():
    return {"status": "success", "data": plan_request.list_plans()}


@router.delete("/api/workflow/plans/{name}")
async def delete_plan_api(name: str):
    try:
        return {"status": "success", **plan_request.delete_plan(name)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/plan/latest")
async def load_latest_plan():
    rows = plan_request.list_plans()
    if not rows:
        return {"status": "error", "msg": "还没有保存过工单"}
    _last = rows[-1]
    body = plan_request.load_plan(_last.get("work_plan") or _last.get("plan_name")) or {}
    return {"status": "success",
            "work_plan": body.get("work_plan") or body.get("plan_name"),
            "work_plan_stamp": body.get("work_plan_stamp"),
            "plan_name": body.get("plan_name"),
            "saved_at": body.get("saved_at"), "payload": body.get("payload")}


@router.get("/api/workflow/run/latest")
async def load_latest_run(run_id: str = ""):
    """最近一次运行结果（默认全库最新一批），前端首屏恢复用。"""
    body = run_request.load_run_latest(run_id or None)
    if not body:
        return {"status": "error", "msg": "还没有运行记录"}
    return {"status": "success", **body}


@router.get("/api/workflow/plan/{name}")
async def load_plan_api(name: str):
    body = plan_request.load_plan(name)
    if not body:
        return {"status": "error", "msg": "工单不存在"}
    return {"status": "success", "data": body}
