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
from Strategies.pipeline.process_sample import run_single_stock_logic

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
    codes: List[str]
    patterns: List[str] = []
    start_date: str = "2026-06-29"
    end_date: str = "2026-10-19"
    target_return: str = "10%"

def execute_pipeline_task(task_id: str, req: TaskRequest):
    TASKS_DB[task_id]["status"] = "running"
    try:
        run_id = runner.gen_run_id("T")
        runner.save_run_changes(run_id, {"task_id": task_id, "params": req.dict()})
        
        results = []
        all_rules = []
        last_pipeline = {}
        all_features = {}
        
        for code in req.codes:
            res = run_single_stock_logic(code, start_date=req.start_date, end_date=req.end_date)
            
            print(f"\n=== [DEBUG] 底层返回 {code} ===")
            print("Features:", res.get("features", "无"))
            
            if isinstance(res, dict):
                if "pipeline" in res:
                    last_pipeline = res["pipeline"]
                if "features" in res and res["features"]:
                    all_features.update(res["features"])
                if res.get("success") and res.get("rules"):
                    all_rules.append(f"--- {code} ---\n" + res["rules"])
            
            results.append({"code": code, "success": res.get("success", False)})
            
        res_dir = runner.RUN_ID_DIR.parent / "results" / run_id
        res_dir.mkdir(parents=True, exist_ok=True)
        with open(res_dir / "summary.json", "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=2)
            
        TASKS_DB[task_id]["status"] = "success"
        TASKS_DB[task_id]["run_id"] = run_id
        TASKS_DB[task_id]["shape_label"] = "单边下跌"
        TASKS_DB[task_id]["rules"] = "\n\n".join(all_rules) if all_rules else "未提取到有效规则"
        TASKS_DB[task_id]["results"] = results
        TASKS_DB[task_id]["pipeline"] = last_pipeline if last_pipeline else {"ERROR_EMPTY": {"status": "failed", "reason": "底层未返回pipeline"}}
        TASKS_DB[task_id]["features"] = all_features
        
        print(f"✅ [任务 {task_id}] 完成，Features长度: {len(all_features)}")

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
