# -*- coding: utf-8 -*-

"""api_server.py —— 进程入口

role: 启动 uvicorn、装配各域 router、装请求日志(run_track)
not_do: 任何业务
surface: 进程入口（无路由）
debt: 无
"""
import sys
import os

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import uvicorn
from infra.api.api_app import create_app
from infra.api import api_sync_data, api_assets, api_runner, api_workflow, api_labels, api_params, api_local, api_read_source, api_task, api_git

app = create_app()
app.include_router(api_sync_data.router)
app.include_router(api_assets.router)
app.include_router(api_task.router)
app.include_router(api_git.router)
app.include_router(api_workflow.router)
app.include_router(api_runner.router)
app.include_router(api_params.router)
app.include_router(api_local.router)
app.include_router(api_read_source.router)
app.include_router(api_labels.router)
from infra.support import run_track
run_track.install(app)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)
