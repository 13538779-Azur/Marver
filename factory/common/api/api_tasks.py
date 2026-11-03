# -*- coding: utf-8 -*-
"""tasks.py —— 任务管理 API"""
import uuid
from datetime import datetime
from typing import List

from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel

from Factory.common.api.api_state import TASKS_DB
from Factory.pipeline.run_pipeline import run_pipeline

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
        print(f"\n🚨 [API 网关] 接收到前端参数: {req.dict()}")
        result = run_pipeline(
            task_type="run_single_stock",
            params=req.dict()
        )
        print(f"🚨 [API 网关] Runner 跑完后的 features 里的 rally_A: {result.get('features', {}).get('rally_A')}")

        if not result.get("success", False) and result.get("status") == "error":
            raise Exception(result.get("msg"))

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