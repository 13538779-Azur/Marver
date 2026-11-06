# -*- coding: utf-8 -*-
from fastapi import APIRouter
from infra.core import db
import json
from datetime import datetime

router = APIRouter()

@router.get("/api/module_config/{module}/latest")
async def get_latest_config(module: str):
    try:
        r = db.query(
            "SELECT def_version, payload FROM module_config WHERE module = %s ORDER BY def_version DESC LIMIT 1",
            (module,), as_df=True
        )
        if r is None or r.empty:
            return {"status": "success", "def_version": None, "payload": None}
        
        payload_str = r.iloc[0]["payload"]
        # MySQL JSON 列返回可能已经是 dict，或者字符串
        payload = json.loads(payload_str) if isinstance(payload_str, str) else payload_str
        
        return {
            "status": "success", 
            "def_version": r.iloc[0]["def_version"], 
            "payload": payload
        }
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/module_config/{module}")
async def save_config(module: str, body: dict):
    try:
        payload = body.get("payload")
        if not payload:
            return {"status": "error", "msg": "缺失 payload"}
            
        now_str = datetime.now().strftime('%y%m%d_%H%M')
        def_version = f"{module}_{now_str}"
        
        # 直接交给底层处理，API 保持绝对纯净
        db.save_module_config(
            module=module, 
            def_version=def_version, 
            payload=payload, 
            description=body.get("description", "手动保存")
        )
        
        return {"status": "success", "def_version": def_version}
    except Exception as e:
        return {"status": "error", "msg": str(e)}