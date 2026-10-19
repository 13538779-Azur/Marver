# -*- coding: utf-8 -*-
import sys
import os
import time
import uuid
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
        
        for code in req.codes:
            # 调用底层流水线
            res = run_single_stock_logic(code, start_date=req.start_date, end_date=req.end_date)
            
            if isinstance(res, dict):
                success = res.get("success", False)
                # 核心：强行把底层返回的 pipeline 抓取下来
                if "pipeline" in res:
                    last_pipeline = res["pipeline"]
                
                if success and res.get("rules"):
                    all_rules.append(f"--- {code} ---\\n" + res["rules"])
            else:
                success = res
            results.append({"code": code, "success": success})
            
        import json
        res_dir = runner.RUN_ID_DIR.parent / "results" / run_id
        res_dir.mkdir(parents=True, exist_ok=True)
        with open(res_dir / "summary.json", "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=2)
            
        has_success = any(r["success"] for r in results)
        
        TASKS_DB[task_id]["status"] = "success"
        TASKS_DB[task_id]["run_id"] = run_id
        TASKS_DB[task_id]["shape_label"] = "单边下跌" if has_success else "未进入研究范围"
        TASKS_DB[task_id]["rules"] = "\\n\\n".join(all_rules) if all_rules else "未提取到有效规则"
        TASKS_DB[task_id]["results"] = results
        
        # 强制赋值，如果 last_pipeline 还空，给个默认的 14 个空步骤占位
        if not last_pipeline:
            TASKS_DB[task_id]["pipeline"] = {"ERROR_EMPTY": {"status": "failed", "reason": "底层未返回pipeline"}}
        else:
            TASKS_DB[task_id]["pipeline"] = last_pipeline
        
    except Exception as e:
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

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)
