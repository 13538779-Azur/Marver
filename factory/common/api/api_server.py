# -*- coding: utf-8 -*-
"""server.py —— API 服务组装与启动"""
import sys
import os

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import uvicorn
from Infra.core.api_app import create_app

# 导入 4 大核心域
from Factory.common.api import api_workflow, api_data, api_tasks, api_label_params

app = create_app()

# 挂载路由
app.include_router(api_workflow.router)      # 流程(DAG/契约/工单)
app.include_router(api_data.router)          # 数据(同步/股票/案例)
app.include_router(api_tasks.router)         # 任务(轮询)
app.include_router(api_label_params.router)  # 标签与参数

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)