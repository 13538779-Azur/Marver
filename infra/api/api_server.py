# -*- coding: utf-8 -*-
"""Infra/api/api_server.py —— API 服务组装与启动"""
import sys
import os

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import uvicorn
from infra.api.api_app import create_app

# 导入路由（暂时移除 api_workflow，因为它带有旧依赖）
from infra.api import api_sync_data, api_tasks, api_module_config, api_asset_registry, api_test, api_asset_scan, api_rebuild_task
# 如果你还有其他强依赖旧逻辑的路由，也先注释掉

app = create_app()

# 暂时注释掉旧的同步逻辑
# from infra.contracts.registry import sync_registry_to_db
# sync_registry_to_db()

# 注册路由
# app.include_router(api_workflow.router)  # 先不让它启动，避免报错阻断服务
app.include_router(api_sync_data.router)
app.include_router(api_tasks.router)         
app.include_router(api_module_config.router)
app.include_router(api_asset_registry.router)  
app.include_router(api_test.router)
app.include_router(api_asset_scan.router)    # 保留我们的资产清单扫描接口
app.include_router(api_rebuild_task.router)  # 重构过程任务看板

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)