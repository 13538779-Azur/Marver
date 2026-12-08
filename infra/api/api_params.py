# -*- coding: utf-8 -*-

"""api_params.py —— 配置(config)域出口

role: 配置文件 latest/保存；算子参数历史(ops_params)
not_do: 版本号生成与文件结构(config_request.save_config 管版本+latest)
surface: GET /api/config/{name}/latest；POST /api/config/{name}；POST /api/workflow/params；GET /api/workflow/params/{func}/{slot}[/{version}]
debt: 直接调 store_local，待下沉 processing
"""
from typing import Any, Dict

from fastapi import APIRouter
from pydantic import BaseModel

from infra.support.domain import config_request
from infra.support.domain import ops_request

router = APIRouter()


# ═══ 1.5 键值配置（label_params 等非图纸配置） ═══
class ConfigSaveRequest(BaseModel):
    payload: Dict[str, Any]
    description: str = ""


@router.get("/api/config/{name}/latest")
async def get_latest_config(name: str):
    r = config_request.latest_config(name)
    return {"status": "success", **r}


@router.post("/api/config/{name}")
async def save_config_api(name: str, req: ConfigSaveRequest):
    r = config_request.save_config(name, req.payload, req.description)
    return {"status": "success", **r}


# ═══ 4. 算子参数 / 阈值（独立版本化） ═══

class OpsParamsSaveRequest(BaseModel):
    func: str
    slot: str = ""
    payload: Dict[str, Any]


@router.post("/api/workflow/params")
async def save_ops_params_api(req: OpsParamsSaveRequest):
    try:
        r = ops_request.save_ops_params(req.func, req.slot, req.payload)
        return {"status": "success", **r}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/params/{func}/{slot}")
async def list_ops_params_api(func: str, slot: str = "empty"):
    try:
        actual_slot = "" if slot == "empty" else slot
        return {"status": "success", "data": ops_request.list_ops_params(func, actual_slot)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}


@router.get("/api/workflow/params/{func}/{slot}/{version}")
async def load_ops_params_api(func: str, slot: str, version: str):
    try:
        actual_slot = "" if slot == "empty" else slot
        return {"status": "success", "data": ops_request.load_ops_params(func, actual_slot, version)}
    except Exception as e:
        return {"status": "error", "msg": f"{type(e).__name__}: {e}"}
