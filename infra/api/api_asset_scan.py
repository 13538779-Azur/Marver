# -*- coding: utf-8 -*-
"""api_asset_scan.py —— calculators 物理目录扫描接口"""
from fastapi import APIRouter, Body
from pydantic import BaseModel
from infra.support.asset_scanner import scan_assets
from infra.support.asset_plan_writer import write_asset_plan
from infra.support.architect_scanner import generate_architect_tree
from infra.support.rebuild_task_state import get_tasks, save_tasks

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

@router.get("/api/assets/architect")
async def get_architect_tree():
    """生成并返回项目树形架构（物理目录扫描）"""
    try:
        # 每次请求都重新扫描覆盖，保证永远是最新
        path = generate_architect_tree()
        import json
        # 兼容 str 路径和 Path 对象
        if isinstance(path, str):
            with open(path, "r", encoding="utf-8") as f:
                tree_data = json.load(f)
        else:
            tree_data = json.loads(path.read_text(encoding="utf-8"))
        return {"status": "success", "tree": tree_data}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/assets/tasks")
async def read_asset_tasks():
    """获取当前的信号灯状态"""
    return {"status": "success", "data": get_tasks()}

@router.post("/api/assets/tasks")
async def update_asset_tasks(data: dict = Body(...)):
    """保存信号灯状态"""
    try:
        save_tasks(data)
        return {"status": "success"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}