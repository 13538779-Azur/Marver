# -*- coding: utf-8 -*-
"""params.py —— 参数管理 API"""
import os
import json

from fastapi import APIRouter

from Infra.core import temp
from Infra.coordinate import runner

router = APIRouter()


@router.get("/api/params/{profile}")
async def get_params(profile: str):
    try:
        params = temp.load_params(profile)
        return {"status": "success", "profile": profile, "params": params}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/params/{profile}")
async def save_params(profile: str, payload: dict):
    try:
        run_id = runner.gen_run_id("S")
        run_dir, _ = runner.create_run_dirs(run_id)

        temp.set_params_batch(profile, "eval", payload, run_id=run_id)

        snapshot_path = os.path.join(run_dir, f"params_H_{run_id}.json")
        with open(snapshot_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)

        return {"status": "success", "msg": "参数已保存", "run_id": run_id}
    except Exception as e:
        return {"status": "error", "msg": str(e)}