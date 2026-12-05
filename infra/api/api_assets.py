# -*- coding: utf-8 -*-
"""api_assets.py —— 资产域：扫描 / 导出计划 / 架构树 / 节点库

  GET  /api/assets/scan        扫描算法资产
  POST /api/assets/export-plan 导出资产计划
  GET  /api/assets/architect   架构树数据
  GET  /api/assets/nodes       可进 DAG 的算子（唯一来源 registry）
"""
from fastapi import APIRouter
from pydantic import BaseModel

from infra.contracts.registry import build
from infra.contracts.schema.schema_param import schema_param
from infra.support.assets.asset_plan_writer import write_asset_plan
from infra.support.tools import split_join, store_domains as store

router = APIRouter()


class AssetItem(BaseModel):
    category: str
    file: str
    func: str


class ExportPlanRequest(BaseModel):
    items: list[AssetItem]


@router.get("/api/assets/scan")
async def scan_calculator_assets():
    """重扫：采集 → 三口校验 → 组装，落 architect.json，回快照。"""
    try:
        ov = split_join.read_overview(refresh=True)
        snap = split_join.assemble(ov, split_join.run_checks(split_join.classify(ov)))
        return {"status": "success", "snapshot": snap}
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
    """只读快照（generated_at / summary / tree）。"""
    try:
        snap = store.load_architect()
        return {"status": "success", "snapshot": snap} if snap else {"status": "empty", "msg": "尚未扫描，点右上刷新开始"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/assets/nodes")
async def get_assets_nodes():
    """可进 DAG 的算子清单：只认 registry 里 is_node=True 的"""
    try:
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
                    "schema": schema_param(n["contract"]["params"]),
                    "schema_aux": schema_param(n["contract"].get("params_aux") or {}),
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
