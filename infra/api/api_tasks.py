# -*- coding: utf-8 -*-
"""Infra/api/api_tasks.py —— 任务状态与异步执行域"""
import uuid
from datetime import datetime
from typing import List

from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel

# 全局任务内存状态字典（替代原先的 api_state.py）
TASKS_DB = {}

router = APIRouter()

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
        # TODO: 旧版 run_pipeline 已被废弃，未来这里应改为调用 DAG 引擎
        # 为了不让后端崩溃，这里先接入 Factory.sample_process 里的真实逻辑，或者抛出警告
        from Factory.sample_process import run_single_stock_logic
        code = req.codes[0] if req.codes else "600272"
        result = run_single_stock_logic(
            code=code, 
            start_date=req.start_date, 
            end_date=req.end_date, 
            strategy_id=req.strategy_id
        )

        TASKS_DB[task_id]["status"] = "success"
        TASKS_DB[task_id]["features"] = result.get("features", {})
        TASKS_DB[task_id]["pipeline"] = result.get("pipeline", {})
        TASKS_DB[task_id]["rules"] = result.get("rules", "")

        print(f"✅ [任务 {task_id}] 完成")

    except Exception as e:
        import traceback
        traceback.print_exc()
        TASKS_DB[task_id]["status"] = "failed"
        TASKS_DB[task_id]["error"] = str(e)

@router.post("/api/tasks")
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

@router.get("/api/tasks/{task_id}")
async def get_task_status(task_id: str):
    if task_id not in TASKS_DB:
        return {"error": "Task not found"}
    return TASKS_DB[task_id]