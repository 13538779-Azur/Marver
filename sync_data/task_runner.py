# -*- coding: utf-8 -*-
"""task_runner.py —— 同步任务执行体

role: 进程内任务表 + 后台执行体：登记任务、跑下载/同步、回写状态与日志
not_do: 不登记路由（api_sync_data）、不做 HTTP、任务表不持久化
surface: enqueue(mode)；run_sync_task(task_id, mode)；TASKS_DB
debt: TASKS_DB 只在内存，重启即失；与 task_control 的停止信号是唯一协作点
"""
import time
import uuid

from infra.support.task_control import clear_stop, is_stop_requested
from sync_data.fetch_daily import run_download_and_save
from sync_data.sync import run_metrics_sync

TASKS_DB: dict = {}          # task_id -> {status, msg, logs}


def enqueue(mode: str) -> str:
    """登记一个新任务并返回 task_id；执行交给调用方（BackgroundTasks）。"""
    clear_stop()
    task_id = "sync_" + str(uuid.uuid4())[:6]
    TASKS_DB[task_id] = {"status": "pending", "msg": "任务已排队...", "logs": []}
    return task_id


def run_sync_task(task_id: str, mode: str) -> None:
    """后台执行：fetch / sync / all，进度写回 TASKS_DB。"""
    clear_stop()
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
