# -*- coding: utf-8 -*-
"""api_sync.py —— 数据抓取与同步 API"""
import uuid
import time

from fastapi import APIRouter, BackgroundTasks

from Factory.common.api.api_state import TASKS_DB
from Factory.datasync.fetch_daily import run_download_and_save
from Factory.datasync.sync import run_metrics_sync

router = APIRouter()


def run_task(task_id: str, mode: str):
    TASKS_DB[task_id]["status"] = "running"
    
    def update_progress(msg):
        # 更新当前最新的一句话，同时追加到历史日志中
        TASKS_DB[task_id]["msg"] = msg
        TASKS_DB[task_id]["logs"].append(msg)

    try:
        if mode in ("fetch", "all"):
            update_progress("开始从新浪下载全市场日线数据...")
            success = run_download_and_save(progress_cb=update_progress)
            if not success:
                raise Exception("数据抓取失败，请查看后端终端日志。")
                
        if mode in ("sync", "all"):
            update_progress("开始计算衍生指标与K线形态...")
            time.sleep(1)
            success = run_metrics_sync(progress_cb=update_progress)
            if not success:
                raise Exception("指标同步失败，请查看后端终端日志。")

        TASKS_DB[task_id]["status"] = "success"
        update_progress("🎉 任务全部执行完毕！")
    except Exception as e:
        TASKS_DB[task_id]["status"] = "error"
        update_progress(f"❌ 执行出错: {str(e)}")


@router.post("/api/sync/run")
async def trigger_sync(background_tasks: BackgroundTasks, mode: str = "all"):
    try:
        task_id = "sync_" + str(uuid.uuid4())[:6]
        # 初始化时带上空的 logs 数组
        TASKS_DB[task_id] = {"status": "pending", "msg": "任务已排队...", "logs": []}
        
        background_tasks.add_task(run_task, task_id, mode)
        
        return {"status": "success", "task_id": task_id}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/sync/status/{task_id}")
async def get_sync_status(task_id: str):
    if task_id not in TASKS_DB:
        return {"status": "error", "msg": "任务不存在"}
    return TASKS_DB[task_id]