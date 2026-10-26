# -*- coding: utf-8 -*-
import sys
import os
import time
import uuid
import json
from datetime import datetime
from typing import List
from pydantic import BaseModel
from fastapi import FastAPI, BackgroundTasks, UploadFile, File, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import subprocess
from infra.core import sync, db_io

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infra.core import runner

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
        print(f"\n🚨 [API 网关] 接收到前端参数: {req.dict()}")
        result = runner.execute_task(
            task_type="run_single_stock", 
            params=req.dict()
        )
        print(f"🚨 [API 网关] Runner 跑完后的 features 里的 rally_A: {result.get('features', {}).get('rally_A')}")
        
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
    from infra.core import db_io
    try:
        params = db_io.load_params(profile)
        return {"status": "success", "profile": profile, "params": params}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.post("/api/params/{profile}")
async def save_params(profile: str, payload: dict):
    from infra.core import db_io, runner
    import json
    try:
        # 1. 生成留痕 run_id 并建目录
        run_id = runner.gen_run_id("S")
        run_dir, _ = runner.create_run_dirs(run_id)
        
        # 2. 写入数据库
        db_io.set_params_batch(profile, "eval", payload, run_id=run_id)
        
        # 3. 落盘参数快照
        snapshot_path = os.path.join(run_dir, f"params_H_{run_id}.json")
        with open(snapshot_path, "w", encoding="utf-8") as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
            
        return {"status": "success", "msg": "参数已保存", "run_id": run_id}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@app.get("/api/work_orders")
async def get_work_orders():
    """获取所有本地保存的工作单列表"""
    try:
        from factory.work_order import list_work_orders
        return {"status": "success", "data": list_work_orders()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.get("/api/work_orders/{name}")
async def get_work_order_detail(name: str):
    """获取指定工作单的完整参数"""
    try:
        from factory.work_order import get_work_order_params
        params = get_work_order_params(name)
        if params is None:
            return {"status": "error", "msg": "工作单不存在"}
        return {"status": "success", "params": params}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.post("/api/work_orders")
async def save_work_order_route(payload: dict):
    try:
        from factory.work_order import save_work_order
        name = payload.get("order_name", "").strip()
        if not name:
            return {"status": "error", "msg": "工作单名称不能为空"}
        
        result = save_work_order(name, payload)
        return {"status": "success", **result}
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "msg": str(e)}


@app.get("/api/stock_name/{code}")
async def get_stock_name(code: str):
    """根据股票代码获取名称"""
    from infra.core import db_io
    try:
        res = db_io.query("SELECT name FROM User_base WHERE code = %s LIMIT 1", (code,))
        if res:
            return {"status": "success", "name": res[0][0]}
        return {"status": "error", "msg": "未找到股票"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.get("/api/latest_date")
async def get_latest_date():
    """获取 User_daily 中最新的一天交易日"""
    from infra.core import db_io
    try:
        res = db_io.query("SELECT MAX(日期) FROM User_daily")
        if res and res[0][0]:
            return {"status": "success", "date": str(res[0][0])}
        return {"status": "error", "msg": "数据库为空"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


# ==========================================
# 案例池 API (case_stocks)
# ==========================================
class CaseStockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""

@app.post("/api/case_stocks")
async def add_case(payload: CaseStockRequest):
    """添加或更新案例股票"""
    from infra.core import db_io
    try:
        db_io.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.get("/api/case_stocks")
async def list_cases(tag: str = None):
    """获取案例池列表"""
    from infra.core import db_io
    try:
        df = db_io.list_case_stocks(tag)
        if df is None:
            return {"status": "success", "data": []}
        return {"status": "success", "data": df.to_dict('records')}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    """从案例池中移除股票"""
    from infra.core import db_io
    try:
        db_io.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)

# ==========================================
# 数据同步接口 (上传 SQL 并异步计算)
# ==========================================
def run_sync_task(task_id: str, file_path: str):
    import pymysql
    TASKS_DB[task_id]["status"] = "importing"
    TASKS_DB[task_id]["msg"] = "正在读取本地 SQL 文件..."
    
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            lines = f.readlines()
        total_lines = len(lines)
        
        conn = db_io.get_conn()
        cur = conn.cursor()
        current_sql = ""
        
        # 逐行读取，实时报进度
        for i, line in enumerate(lines):
            if line.strip().startswith("--") or line.strip().startswith("#"):
                continue
            current_sql += line
            if ";" in line:
                try:
                    cur.execute(current_sql)
                except Exception as e:
                    pass
                current_sql = ""
                
                # 每 1000 行更新一次前端状态
                if i % 1000 == 0:
                    TASKS_DB[task_id]["msg"] = f"正在导入数据... {i+1}/{total_lines} 行"
        
        conn.commit()
        cur.close()
        conn.close()
        
        # 导入结束，开始计算
        TASKS_DB[task_id]["status"] = "calculating"
        def update_progress(msg):
            TASKS_DB[task_id]["msg"] = msg
            
        update_progress("数据导入成功，正在计算衍生指标...")
        success = sync.run_metrics_sync(progress_cb=update_progress)
        
        if success:
            TASKS_DB[task_id]["status"] = "success"
            TASKS_DB[task_id]["msg"] = "数据同步完成！"
        else:
            TASKS_DB[task_id]["status"] = "error"
            TASKS_DB[task_id]["msg"] = "计算过程中发生错误，请查看后端终端日志"
            
    except Exception as e:
        TASKS_DB[task_id]["status"] = "error"
        TASKS_DB[task_id]["msg"] = str(e)
        print(f"Task {task_id} error: {e}")
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


@app.post("/api/sync/upload")
async def upload_sync_file(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    if not file.filename.endswith(".sql"):
        return {"status": "error", "msg": "仅支持 .sql 文件"}
        
    task_id = str(uuid.uuid4())[:8]
    
    # 确保保存目录存在
    upload_dir = os.path.join(ROOT_DIR, "data", "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{task_id}_{file.filename}")
    
    # 写入本地文件
    with open(file_path, "wb") as buffer:
        content = await file.read()
        buffer.write(content)
        
    # 注册任务并启动后台
    TASKS_DB[task_id] = {"status": "pending", "msg": "文件已接收，排队中..."}
    background_tasks.add_task(run_sync_task, task_id, file_path)
    
    return {"status": "success", "task_id": task_id}

# ==========================================
# 独立功能：本地 SQL 文件导入与数据同步
# ==========================================
def run_sync_task(task_id: str, file_path: str):
    import pymysql
    TASKS_DB[task_id]["status"] = "importing"
    TASKS_DB[task_id]["msg"] = "正在读取本地 SQL 文件..."
    
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            lines = f.readlines()
        total_lines = len(lines)
        
        conn = db_io.get_conn()
        cur = conn.cursor()
        current_sql = ""
        
        # 逐行读取，实时报进度
        for i, line in enumerate(lines):
            if line.strip().startswith("--") or line.strip().startswith("#"):
                continue
            current_sql += line
            if ";" in line:
                try:
                    cur.execute(current_sql)
                except Exception as e:
                    pass
                current_sql = ""
                
                # 每 1000 行更新一次前端状态
                if i % 1000 == 0:
                    TASKS_DB[task_id]["msg"] = f"正在导入数据... {i+1}/{total_lines} 行"
        
        conn.commit()
        cur.close()
        conn.close()
        
        # 导入结束，开始计算
        TASKS_DB[task_id]["status"] = "calculating"
        def update_progress(msg):
            TASKS_DB[task_id]["msg"] = msg
            
        update_progress("数据导入成功，正在计算衍生指标...")
        success = sync.run_metrics_sync(progress_cb=update_progress)
        
        if success:
            TASKS_DB[task_id]["status"] = "success"
            TASKS_DB[task_id]["msg"] = "数据同步完成！"
        else:
            TASKS_DB[task_id]["status"] = "error"
            TASKS_DB[task_id]["msg"] = "计算过程中发生错误，请查看后端终端日志"
            
    except Exception as e:
        TASKS_DB[task_id]["status"] = "error"
        TASKS_DB[task_id]["msg"] = str(e)
        print(f"Task {task_id} error: {e}")
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


@app.post("/api/sync/upload")
async def upload_sync_file(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    if not file.filename.endswith(".sql"):
        return {"status": "error", "msg": "仅支持 .sql 文件"}
        
    task_id = "sync_" + str(uuid.uuid4())[:6]
    
    upload_dir = os.path.join(ROOT_DIR, "data", "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{task_id}_{file.filename}")
    
    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())
        
    TASKS_DB[task_id] = {"status": "pending", "msg": "排队中..."}
    background_tasks.add_task(run_sync_task, task_id, file_path)
    
    return {"status": "success", "task_id": task_id}
