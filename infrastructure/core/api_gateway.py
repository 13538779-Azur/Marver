# -*- coding: utf-8 -*-
"""
Marver 唯一的 FastAPI 网关
职责：接收请求、调度后台任务、返回状态。不写任何业务逻辑。
"""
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

# 动态注入 Marver 根目录
_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

# 导入基础设施和业务引擎
from infrastructure.core import runner
from Strategies.pipeline.process_sample import run_single_stock_logic

app = FastAPI(title="Marver API Gateway")

# 解决跨域问题，允许 React 前端访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # 开发阶段允许所有
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 内存中的任务数据库（MVP阶段用字典，后续换 MySQL）
TASKS_DB = {}

# --- 数据模型 ---
class TaskRequest(BaseModel):
    codes: List[str]
    target_return: str
    patterns: List[str]
    start_date: str
    end_date: str

# --- 后台执行逻辑 ---
def execute_pipeline_task(task_id: str, req: TaskRequest):
    TASKS_DB[task_id]["status"] = "running"
    try:
        run_id = runner.gen_run_id("T")
        
        # 1. 补上留痕：保存参数快照到 data/Run_ID/
        runner.save_run_changes(run_id, {"task_id": task_id, "params": req.dict()})
        
        # 2. 串行跑批
        results = []
        for code in req.codes:
            success = run_single_stock_logic(code)
            results.append({"code": code, "success": success})
            
        # 3. (可选) 把跑批结果集存到 data/results/<run_id>/
        import json
        res_dir = runner.RUN_ID_DIR.parent / "results" / run_id
        res_dir.mkdir(parents=True, exist_ok=True)
        with open(res_dir / "summary.json", "w", encoding="utf-8") as f:
            json.dump(results, f, ensure_ascii=False, indent=2)
            
        TASKS_DB[task_id]["status"] = "success"
        TASKS_DB[task_id]["run_id"] = run_id
    except Exception as e:
        TASKS_DB[task_id]["status"] = "failed"
        TASKS_DB[task_id]["shape_label"] = "未进入研究范围"
        TASKS_DB[task_id]["error"] = str(e)

# --- API 接口 ---
@app.post("/api/tasks")
async def create_task(req: TaskRequest, background_tasks: BackgroundTasks):
    """接收前端参数，创建后台任务，立刻返回 Task ID"""
    task_id = str(uuid.uuid4())[:8]
    TASKS_DB[task_id] = {
        "task_id": task_id,
        "status": "pending",
        "created_at": datetime.now().isoformat(),
        "params": req.dict()
    }
    
    # 丢给后台去跑
    background_tasks.add_task(execute_pipeline_task, task_id, req)
    
    return {"status": "accepted", "task_id": task_id}

@app.get("/api/tasks/{task_id}")
async def get_task_status(task_id: str):
    """前端轮询查询任务状态"""
    if task_id not in TASKS_DB:
        return {"error": "Task not found"}
    return TASKS_DB[task_id]

if __name__ == "__main__":
    print("🚀 Marver API Gateway 启动...")
    uvicorn.run(app, host="127.0.0.1", port=8899)
