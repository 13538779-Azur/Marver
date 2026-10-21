# -*- coding: utf-8 -*-
import sys
import os
import time
import uuid
import json
from datetime import datetime
from typing import List
from pydantic import BaseModel
from fastapi import FastAPI, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core import runner

app = FastAPI(title="Marver API Gateway")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

TASKS_DB = {}

class TaskRequest(BaseModel):
    strategy_id: str = "single_down_v1"
    codes: List[str]
    patterns: List[str] = []
    start_date: str = "2026-06-29"
    end_date: str = "2026-10-19"
    target_return: str = "10%"

def execute_pipeline_task(task_id: str, req: TaskRequest):
    TASKS_DB[task_id]["status"] = "running"
    try:
        # 🚨 核心：把所有活都扔给 runner，网关绝对不参与计算和文件落盘
        result = runner.execute_task(
            task_type="run_single_stock", 
            params=req.dict()
        )
        
        if not result.get("success", False) and result.get("status") == "error":
            raise Exception(result.get("msg"))

        # 只负责把 runner 返回的结果，存入内存供前端轮询
        TASKS_DB[task_id]["status"] = "success"
        TASKS_DB[task_id]["run_id"] = result.get("run_id")
        TASKS_DB[task_id]["features"] = result.get("features", {})
        TASKS_DB[task_id]["pipeline"] = result.get("pipeline", {})
        TASKS_DB[task_id]["rules"] = result.get("rules", "")
        
        print(f"✅ [任务 {task_id}] 完成，Run_ID: {TASKS_DB[task_id]['run_id']}")

    except Exception as e:
        import traceback
        traceback.print_exc()
        TASKS_DB[task_id]["status"] = "failed"
        TASKS_DB[task_id]["error"] = str(e)

@app.post("/api/tasks")
async def create_task(req: TaskRequest, background_tasks: BackgroundTasks):
    task_id = str(uuid.uuid4())[:8]
    TASKS_DB[task_id] = {
        "task_id": task_id,
        "status": "pending",
        "created_at": datetime.now().isoformat(),
        "params": req.dict()
    }
    background_tasks.add_task(execute_pipeline_task, task_id, req)
    return {"status": "accepted", "task_id": task_id}

@app.get("/api/tasks/{task_id}")
async def get_task_status(task_id: str):
    if task_id not in TASKS_DB:
        return {"error": "Task not found"}
    return TASKS_DB[task_id]

@app.get("/api/params/{profile}")
async def get_params(profile: str):
    from infrastructure.core import db_io
    try:
        params = db_io.load_params(profile)
        return {"status": "success", "profile": profile, "params": params}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.post("/api/params/{profile}")
async def save_params(profile: str, payload: dict):
    from infrastructure.core import db_io
    try:
        for k, v in payload.items():
            if v is None or v == "" or v == "None":
                db_io.set_param(profile, "eval", k, "None", dtype='str')
            elif isinstance(v, bool):
                db_io.set_param(profile, "eval", k, int(v), dtype='int')
            elif isinstance(v, int):
                db_io.set_param(profile, "eval", k, v, dtype='int')
            elif isinstance(v, float):
                db_io.set_param(profile, "eval", k, v, dtype='float')
            else:
                db_io.set_param(profile, "eval", k, str(v), dtype='str')
        return {"status": "success", "msg": "参数已保存"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)
