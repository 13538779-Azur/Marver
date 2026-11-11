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

# 统一使用 api_sync_data
from infra.api import api_workflow, api_sync_data, api_tasks, api_module_config, api_asset_registry, api_test
from infra.contracts.registry import sync_registry_to_db

app = create_app()
sync_registry_to_db()

app.include_router(api_workflow.router)      
app.include_router(api_sync_data.router)     # 已修改
app.include_router(api_tasks.router)         
app.include_router(api_module_config.router)
app.include_router(api_asset_registry.router)  
app.include_router(api_test.router)

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)