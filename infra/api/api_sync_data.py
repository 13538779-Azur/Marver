# -*- coding: utf-8 -*-
"""api_data.py —— 数据与基础信息域 (包含同步、股票基础信息、案例池)"""
import uuid
import time
from fastapi import APIRouter, BackgroundTasks
from pydantic import BaseModel

from infra.core import db
from factory.common import temp
from infra.core.task_control import request_stop, clear_stop, is_stop_requested
# 从 api_tasks 导入共享的任务状态字典
from infra.api.api_tasks import TASKS_DB 
from sync_data.fetch_daily import run_download_and_save
from sync_data.sync import run_metrics_sync

router = APIRouter()

# ==========================================
# 1. 数据同步与任务
# ==========================================
def run_sync_task(task_id: str, mode: str):
    clear_stop()  # 🚨强制清空停止信号，防止旧状态污染
    TASKS_DB[task_id]["status"] = "running"
    
    def update_progress(msg):
        TASKS_DB[task_id]["msg"] = msg
        TASKS_DB[task_id].setdefault("logs", []).append(msg)

    try:
        if mode in ("fetch", "all"):
            success = run_download_and_save(progress_cb=update_progress)
            if not success:
                if is_stop_requested():
                    TASKS_DB[task_id]["status"] = "error"
                    update_progress("🛑 用户手动中止了下载任务。")
                    return
                raise Exception("数据抓取失败")
                
        if mode in ("sync", "all"):
            time.sleep(1)
            if is_stop_requested():
                TASKS_DB[task_id]["status"] = "error"
                update_progress("🛑 用户手动中止了任务。")
                return
                
            success = run_metrics_sync(progress_cb=update_progress)
            if not success:
                if is_stop_requested():
                    TASKS_DB[task_id]["status"] = "error"
                    update_progress("🛑 用户手动中止了同步任务。")
                    return
                raise Exception("指标同步失败")
            
        TASKS_DB[task_id]["status"] = "success"
        update_progress("🎉 任务全部执行完毕！")
    except Exception as e:
        TASKS_DB[task_id]["status"] = "error"
        update_progress(f"❌ 执行出错: {str(e)}")

@router.post("/api/sync/run")
async def trigger_sync(background_tasks: BackgroundTasks, mode: str = "all"):
    clear_stop()  # 每次启动新任务前，重置刹车信号
    task_id = "sync_" + str(uuid.uuid4())[:6]
    TASKS_DB[task_id] = {"status": "pending", "msg": "任务已排队...", "logs": []}
    background_tasks.add_task(run_sync_task, task_id, mode)
    return {"status": "success", "task_id": task_id}

@router.post("/api/sync/stop")
async def stop_sync():
    """停止当前正在执行的同步任务"""
    request_stop()
    return {"status": "success", "msg": "已发送停止指令"}

@router.get("/api/sync/status/{task_id}")
async def get_sync_status(task_id: str):
    return TASKS_DB.get(task_id, {"status": "error", "msg": "任务不存在"})

# ==========================================
# 2. 股票基础信息
# ==========================================
@router.get("/api/stock_name/{code}")
async def get_stock_name(code: str):
    try:
        res = db.query("SELECT name FROM User_base WHERE code = %s LIMIT 1", (code,))
        if res:
            return {"status": "success", "name": res[0]['name']}
        return {"status": "error", "msg": "未找到股票"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/latest_date")
async def get_latest_date():
    try:
        res = db.query("SELECT MAX(日期) AS max_date FROM User_daily")
        if res and res[0]['max_date']:
            return {"status": "success", "date": str(res[0]['max_date'])}
        return {"status": "error", "msg": "数据库为空"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

# ==========================================
# 3. 案例池
# ==========================================
class CaseStockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""

@router.post("/api/case_stocks")
async def add_case(payload: CaseStockRequest):
    try:
        temp.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.get("/api/case_stocks")
async def list_cases(tag: str = None):
    try:
        df = temp.list_case_stocks(tag)
        return {"status": "success", "data": [] if df is None else df.to_dict("records")}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    try:
        temp.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
