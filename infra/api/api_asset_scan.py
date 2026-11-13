# -*- coding: utf-8 -*-
"""api_asset_scan.py —— calculators 物理目录扫描接口"""
from fastapi import APIRouter
from pydantic import BaseModel
from infra.support.asset_scanner import scan_assets
from infra.support.asset_plan_writer import write_asset_plan

router = APIRouter()

class AssetItem(BaseModel):
    category: str
    file: str
    func: str

class ExportPlanRequest(BaseModel):
    items: list[AssetItem]

@router.get("/api/assets/scan")
async def scan_calculator_assets():
    """扫描 calculators/ 物理目录，返回函数级资产清单"""
    try:
        return {"status": "success", "assets": scan_assets()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/assets/export-plan")
async def export_asset_plan(req: ExportPlanRequest):
    """导出勾选的待修改项到 Marver/data/asset_plan.json"""
    try:
        items = [i.model_dump() for i in req.items]
        path = write_asset_plan(items)
        return {"status": "success", "path": str(path), "count": len(items)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}