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
        # 旧版流水线已废弃，统一由 DAG 引擎接管
        TASKS_DB[task_id]["status"] = "error"
        TASKS_DB[task_id]["msg"] = "❌ 旧版硬编码流水线已废弃，请前往 '工单配置' 页面使用 DAG 可视化编排运行。"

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