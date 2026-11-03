# -*- coding: utf-8 -*-
"""sync.py —— 数据同步 API"""
import os
import uuid

from fastapi import APIRouter, BackgroundTasks, UploadFile, File

from Factory.common.api.api_state import TASKS_DB
from Infra.core import db
from Factory.datasync import sync

router = APIRouter()


def run_sync_task(task_id: str, file_path: str):
    TASKS_DB[task_id]["status"] = "importing"
    TASKS_DB[task_id]["msg"] = "正在读取本地 SQL 文件..."

    try:
        with open(file_path, "r", encoding="utf-8") as f:
            lines = f.readlines()
        total_lines = len(lines)

        conn = db.get_conn()
        cur = conn.cursor()
        current_sql = ""

        for i, line in enumerate(lines):
            if line.strip().startswith("--") or line.strip().startswith("#"):
                continue
            current_sql += line
            if ";" in line:
                try:
                    cur.execute(current_sql)
                except Exception:
                    pass
                current_sql = ""

                if i % 1000 == 0:
                    TASKS_DB[task_id]["msg"] = f"正在导入数据... {i+1}/{total_lines} 行"

        conn.commit()
        cur.close()
        conn.close()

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


@router.post("/api/sync/upload")
async def upload_sync_file(background_tasks: BackgroundTasks, file: UploadFile = File(...)):
    if not file.filename.endswith(".sql"):
        return {"status": "error", "msg": "仅支持 .sql 文件"}

    task_id = "sync_" + str(uuid.uuid4())[:6]

    from Infra.core.paths import BASE_DIR
    upload_dir = os.path.join(str(BASE_DIR), "data", "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    file_path = os.path.join(upload_dir, f"{task_id}_{file.filename}")

    with open(file_path, "wb") as buffer:
        buffer.write(await file.read())

    TASKS_DB[task_id] = {"status": "pending", "msg": "排队中..."}
    background_tasks.add_task(run_sync_task, task_id, file_path)

    return {"status": "success", "task_id": task_id}