# -*- coding: utf-8 -*-
"""infra/api/api_workflow.py —— 编排（图纸）+ 运行（执行）+ 股票池"""
import importlib
from typing import Any, Dict, List

from fastapi import APIRouter
from fastapi.encoders import jsonable_encoder
from pydantic import BaseModel, ConfigDict

from processing import workflow, read_source, stock_input
from infra.support.tools import store_local
from processing.runner import run
from infra.support.run_id import gen_run_id
from infra.support.run_track import get_logger


# ═══ 函数名 → 函数对象 / 元信息（磁盘 .py 是唯一事实） ═══
def load_registry():
    from infra.contracts.registry import build
    reg, meta = {}, {}
    for node in build()["nodes"]:
        if node.get("domain") == "config":
            continue          # 配置域（labels/pipeline）进树但不执行、不 import
        mod = importlib.import_module(node["path"][:-3].replace("/", "."))
        fn = getattr(mod, node["func"], None)
        if fn is None:
            get_logger("api.workflow").warning("cannot resolve %s in %s", node["func"], node["path"])
            continue
        key = node["name"] if node.get("is_node") else node["func"]
        reg[key] = {"entry": fn, "contract": node.get("contract") or {}}
        meta[key] = node
    return reg, meta


REGISTRY, META = load_registry()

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

class StockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""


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
    try:
        if not req.nodes and req.work_plan:
            stored = store_local.load_plan(req.work_plan) or {}
            payload = stored.get("payload") or stored
            nodes = payload.get("nodes") or []
            edges = payload.get("edges") or []
            plan = payload.get("plan") or workflow.build_plan(nodes, edges)
        else:
            nodes = [n.model_dump() for n in req.nodes]
            edges = [e.model_dump() for e in req.edges]
            plan = workflow.build_plan(nodes, edges)

        run_id = gen_run_id()
        _saved = store_local.save_plan(
            {"nodes": nodes, "edges": edges, "plan": plan},
            name=req.work_plan.strip(),
            last_file=_last_file(nodes), run_id=run_id,
        )
        plan_name = _saved["plan_name"]

        universe = req.universe or "single"
        if universe == "full_market":
            codes = (read_source.resolve_stock_input("full_market") or {}).get("codes") or []
        elif universe == "group":
            codes = (store_local.load_pool("group") or {}).get("codes") or []
        else:
            codes = [req.code] if req.code else []
        if not codes:
            return {"status": "error", "msg": f"没有可运行的标的（universe={universe}）"}

        results = []
        for code in codes:
            try:
                initial_context = {
                    "code": code,
                    "df": read_source.fetch_df(code),
                    "summary": read_source.fetch_summary(code),
                }
                r = run(plan, REGISTRY, initial_context,
                        params_of=read_source.params_of_func,
                        run_id=run_id, plan_name=plan_name, meta=META)
                for _t in r["trace"]:
                    _fn = _t.get("func") or ""
                    _t["operator"] = str(((META.get(_fn) or {}).get("file") or _fn)).replace(".py", "")
                results.append({
                    "code": code,
                    "status": r["status"],
                    "trace": r["trace"],
                    "failed_node": r.get("failed_at"),
                    "context": r["context"],
                    "snapshot": r.get("snapshot") or {},
                    "error": None,
                })
            except Exception as _e:
                _err = f"{type(_e).__name__}: {_e}"
                results.append({
                    "code": code,
                    "status": "error",
                    "trace": [{
                        "func": "",
                        "operator": "fetch",
                        "status": "failed",
                        "ms": 0,
                        "emit": [],
                        "error": _err,
                    }],
                    "failed_node": "fetch",
                    "context": {},
                    "snapshot": {},
                    "error": _err,
                })
                print(f"[WARN] {code} 失败：{_err}")

        snap = dict(results[0].get("snapshot") or {})
        snap["universe"] = universe
        snap["codes"] = codes
        snap["params"] = {s["func"]: read_source.params_of_func(s["func"])
                          for s in (snap.get("steps") or [])}
        saved = store_local.save_run_batch(run_id, snap, results)

        ok_results = [x for x in results if x.get("status") == "ok"] or results
        final_context = ok_results[0]["context"]
        if "df" in final_context:
            final_context["df"] = f"DataFrame(长度: {len(final_context['df'])})"

        failed = saved.get("failed_codes") or []
        return jsonable_encoder({
            "status": "ok" if not failed else "error",
            "msg": f"{len(codes) - len(failed)}/{len(codes)} 只成功" if failed else f"{len(codes)} 只全部成功",
            "run_id": run_id,
            "run_stamp": saved.get("run_stamp"),
            "work_plan": plan_name,
            "work_plan_stamp": _saved.get("work_plan_stamp"),
            "plan_name": plan_name,
            "run_dir": saved["run_dir"],
            "files": [f.split("/")[-1] for f in saved["files"]],
            "failed_at": saved.get("failed_node"),
            "trace": ok_results[0]["trace"],
            "codes": codes,
            "failed_codes": failed,
            "context": final_context,
        })
    except Exception as e:
        get_logger("api.workflow").error("run failed", exc_info=True)
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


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


# ═══ 1.5 键值配置（label_params 等非图纸配置） ═══
class ConfigSaveRequest(BaseModel):
    payload: Dict[str, Any]
    description: str = ""


@router.get("/api/config/{name}/latest")
async def get_latest_config(name: str):
    r = store_local.latest_config(name)
    return {"status": "success", **r}


@router.post("/api/config/{name}")
async def save_config_api(name: str, req: ConfigSaveRequest):
    r = store_local.save_config(name, req.payload, req.description)
    return {"status": "success", **r}


# ═══ 3. 股票池 ═══
class PoolRequest(BaseModel):
    name: str = "group"
    codes: List[str] = []


@router.post("/api/stock_input/pool")
async def save_pool_api(payload: PoolRequest):
    try:
        return {"status": "success", "data": store_local.save_pool(payload.name, payload.codes)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/stock_input/pool")
async def load_pool_api(name: str = "group"):
    try:
        return {"status": "success", "data": store_local.load_pool(name)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/stock_input")
async def add_stock_api(payload: StockRequest):
    try:
        return {"status": "success", "data": stock_input.add_stock(
            payload.code, payload.name, payload.tag, payload.note)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/stock_input")
async def list_stocks_api(tag: str = None):
    try:
        return {"status": "success", "data": stock_input.list_stocks(tag)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.delete("/api/stock_input/{code}")
async def remove_stock_api(code: str, tag: str = "default"):
    try:
        return {"status": "success", "data": stock_input.remove_stock(code, tag)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
        
# ═══ 4. 算子参数 / 阈值（独立版本化） ═══

class OpsParamsSaveRequest(BaseModel):
    func: str
    slot: str = ""
    payload: Dict[str, Any]


@router.post("/api/workflow/params")
async def save_ops_params_api(req: OpsParamsSaveRequest):
    try:
        r = store_local.save_ops_params(req.func, req.slot, req.payload)
        return {"status": "success", **r}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/params/{func}/{slot}")
async def list_ops_params_api(func: str, slot: str = "empty"):
    try:
        actual_slot = "" if slot == "empty" else slot
        return {"status": "success", "data": store_local.list_ops_params(func, actual_slot)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/params/{func}/{slot}/{version}")
async def load_ops_params_api(func: str, slot: str, version: str):
    try:
        actual_slot = "" if slot == "empty" else slot
        return {"status": "success", "data": store_local.load_ops_params(func, actual_slot, version)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}
