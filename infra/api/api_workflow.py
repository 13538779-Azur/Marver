# -*- coding: utf-8 -*-
"""infra/api/api_workflow.py —— 编排（图纸）+ 运行（执行）+ 股票池"""
from typing import Any, Dict, List

from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict

from processing import read_source, workflow
from infra.support.tools import store_local
from processing.workflow import REGISTRY, META
from infra.support.run_id import gen_run_id
from infra.support.run_track import get_logger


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

def _last_file(nodes) -> str:
    """默认工单名取最后一步的 .py 文件名。"""
    for n in reversed(list(nodes)):
        m = META.get(n.type if hasattr(n, "type") else n.get("type")) or {}
        if m.get("file"):
            return m["file"]
    return "workflow"


# ═══ 1. 执行 ═══
@router.post("/api/workflow/run")
@router.post("/api/dag/execute", include_in_schema=False)
async def execute_dag_api(req: DagRequest):
    out = workflow.run_dag(
        [n.model_dump() for n in req.nodes],
        [e.model_dump() for e in req.edges],
        work_plan=(req.work_plan or "").strip(),
        universe=req.universe or "single",
        code=req.code or "",
    )
    return jsonable_encoder(out)


# ═══ 2. 工单保存 / 列表 ═══
# ═══ 1.6 静态校验（不跑数据） ═══
class CheckRequest(BaseModel):
    nodes: List[NodeModel]
    edges: List[EdgeModel]


@router.post("/api/workflow/check")
async def check_workflow_api(req: CheckRequest):
    try:
        nodes = [n.model_dump() for n in req.nodes]
        edges = [e.model_dump() for e in req.edges]
        return {"status": "success",
                **workflow.check_plan(nodes, edges, META, params_of=read_source.params_of_func)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.post("/api/workflow/save")
async def save_plan_api(req: PlanSaveRequest):
    try:
        nodes = [n.model_dump() for n in req.nodes]
        edges = [e.model_dump() for e in req.edges]
        plan = workflow.build_plan(nodes, edges)
        r = store_local.save_plan(
            payload={"nodes": nodes, "edges": edges, "plan": plan},
            name=req.name, last_file=_last_file(nodes),
            description=req.description,
        )
        return {"status": "success",
                "work_plan": r["work_plan"], "work_plan_stamp": r["work_plan_stamp"],
                "plan_name": r["plan_name"], "path": r["path"]}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/plans")
async def list_plans_api():
    return {"status": "success", "data": store_local.list_plans()}


@router.get("/api/workflow/plan/latest")
async def load_latest_plan():
    rows = store_local.list_plans()
    if not rows:
        return {"status": "error", "msg": "还没有保存过工单"}
    _last = rows[-1]
    body = store_local.load_plan(_last.get("work_plan") or _last.get("plan_name")) or {}
    return {"status": "success",
            "work_plan": body.get("work_plan") or body.get("plan_name"),
            "work_plan_stamp": body.get("work_plan_stamp"),
            "plan_name": body.get("plan_name"),
            "saved_at": body.get("saved_at"), "payload": body.get("payload")}


@router.get("/api/workflow/plan/{name}")
async def load_plan_api(name: str):
    body = store_local.load_plan(name)
    if not body:
        return {"status": "error", "msg": "工单不存在"}
    return {"status": "success", "data": body}
