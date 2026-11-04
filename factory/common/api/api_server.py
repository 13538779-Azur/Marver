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
from Factory.common.api import api_tasks, api_params, api_work_orders, api_stock, api_case_stocks, api_sync, api_label_params, api_contract

app = create_app()
app.include_router(api_tasks.router)
app.include_router(api_params.router)
app.include_router(api_work_orders.router)
app.include_router(api_stock.router)
app.include_router(api_case_stocks.router)
app.include_router(api_sync.router)
app.include_router(api_label_params.router)
app.include_router(api_contract.router)


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8899)