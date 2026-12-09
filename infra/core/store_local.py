# -*- coding: utf-8 -*-
"""store_local.py —— 全局唯一写本地的 py（路径口径 + 写盘原语）

role: 全项目唯一的本地路径常量与写盘原语；任何落盘都得经过这里
not_do: 不认识任何业务域（工单/运行/配置/股票池/算子参数/资产在 support/domain/*_request）
surface: _ensure / _write / _read / _append_jsonl / _read_jsonl + RUNS_DIR 等路径常量
debt: 原语名带下划线但跨模块使用
"""
from __future__ import annotations

import json
import os

from infra.core.paths import DATA_DIR

# ═══ 路径常量（全项目唯一） ═══
RUNS_DIR = os.path.join(DATA_DIR, "runs")
PLAN_DIR = os.path.join(RUNS_DIR, "workflow")
STOCK_DIR = os.path.join(RUNS_DIR, "stock_input")
OUTPUT_DIR = os.path.join(RUNS_DIR, "output")
OPS_PARAMS_DIR = os.path.join(RUNS_DIR, "ops_params")

# 交易日志：data/ 顶层，不进 runs
TRADE_DIR = os.path.join(DATA_DIR, "trade")

OPS_PARAMS_FILE = os.path.join(OPS_PARAMS_DIR, "ops_params.jsonl")
WORK_PLAN_FILE = os.path.join(PLAN_DIR, "work_plan.jsonl")
RUN_LOG_FILE = os.path.join(RUNS_DIR, "run.jsonl")

# ═══ 写盘原语 ═══
def _ensure(path: str) -> str:
    os.makedirs(path, exist_ok=True)
    return path


def _write(path: str, body) -> str:
    _ensure(os.path.dirname(path))
    with open(path, "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    return path


def _read(path: str):
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return None


def _append_jsonl(path: str, row: dict) -> str:
    _ensure(os.path.dirname(path))
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return path


def _read_jsonl(path: str) -> list[dict]:
    if not os.path.exists(path):
        return []
    rows = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return rows


def _write_text(path: str, text: str) -> str:
    _ensure(os.path.dirname(path))
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)
    return path


def _read_text(path: str) -> str:
    if not os.path.exists(path):
        return ""
    with open(path, encoding="utf-8") as f:
        return f.read()
