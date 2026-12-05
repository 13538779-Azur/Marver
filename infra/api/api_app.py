# -*- coding: utf-8 -*-

"""api_app.py —— 应用装配

role: create_app() 建 FastAPI 实例、挂载各域 router
not_do: 任何业务
surface: create_app()
debt: 无
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware


def create_app() -> FastAPI:
    app = FastAPI(title="Marver API Gateway")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    return app