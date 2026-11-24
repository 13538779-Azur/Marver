# -*- coding: utf-8 -*-
"""api_module_config.py —— 模块配置读写（后端为本地 config_store，稳定后换表）"""
from decimal import Decimal, ROUND_HALF_UP

from fastapi import APIRouter

from infra.support import config_store

router = APIRouter()


@router.get("/api/module_config/{module}/latest")
async def get_latest_config(module: str):
    try:
        r = config_store.latest(module)
        return {"status": "success", "def_version": r["def_version"], "payload": r["payload"]}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/module_config/{module}")
async def save_config(module: str, body: dict):
    try:
        payload = body.get("payload")
        if not payload:
            return {"status": "error", "msg": "缺失 payload"}

        # label_params：后端接管量能公式 Y = X * 5 / (4 + X)
        if module == "label_params" and "groups" in payload:
            dod_group = next((g for g in payload["groups"] if g["name"] == "turnover_dod"), None)
            ma5_group = next((g for g in payload["groups"] if g["name"] == "turnover_ma5"), None)

            if dod_group and ma5_group:
                for i, row in enumerate(dod_group["rows"]):
                    val = row.get("param_num")
                    if val is not None:
                        try:
                            x = Decimal(str(val))
                            y = (x * Decimal(5)) / (Decimal(4) + x)
                            y_rounded = float(y.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
                            if i < len(ma5_group["rows"]):
                                ma5_group["rows"][i]["param_num"] = y_rounded
                        except Exception:
                            pass

        saved = config_store.save_module_config(
            module=module,
            payload=payload,
            description=body.get("description", "手动保存"),
        )
        return {"status": "success", "def_version": saved["def_version"], "payload": saved["payload"]}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
