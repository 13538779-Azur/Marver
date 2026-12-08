# -*- coding: utf-8 -*-
"""_base.py —— 域二传手的公共头：状态归一 / 时间戳 / 命名

role: 只放被多个域请求共用的纯函数
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: _normalize_status · _clock · stamp · _safe_name · _default_work_plan · plan_name
debt: plan_name 属工单命名，暂放此处供 run 复用
"""
import glob
import json
import os
import re
from datetime import datetime
from infra.core.paths import PROBLEM_FILE as FRONTEND_PROBLEM_FILE

from infra.core.paths import DATA_DIR, REBUILD_DIR
from infra.core.store_local import (
    _append_jsonl, _ensure, _read, _read_jsonl, _read_text, _write, _write_text,
    OPS_PARAMS_FILE, WORK_PLAN_FILE, RUN_LOG_FILE,
    RUNS_DIR, STOCK_DIR, OUTPUT_DIR,
)
from infra.support.tools.time_utils import make_timestamp


_ILLEGAL = re.compile(r'[\\/:*?"<>|\s]+')

_STATUS_MAP = {
    "success": "ok", "ok": "ok",
    "fail": "failed", "failed": "failed", "error": "failed",
    "running": "running", "pending": "pending",
}


def _normalize_status(v) -> str:
    """统一状态枚举：ok / failed / running / pending。"""
    return _STATUS_MAP.get(str(v or "").strip().lower(), str(v or ""))


def _clock() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def stamp(run_id: str) -> str:
    """统一时间戳口径：返回完整 YYMMDD_HHMM（不再截断）。"""
    core = re.sub(r"[^0-9_]", "", run_id or "").lstrip("_")
    return core


def _safe_name(name: str, limit: int = 48) -> str:
    """只做落盘安全清洗，不改语义；中文保留。"""
    return _ILLEGAL.sub("_", (name or "").strip())[:limit]


def _default_work_plan(last_file: str) -> str:
    """默认工单名 = 最后一步算子文件名（去 .py）。"""
    stem = last_file[:-3] if (last_file or "").endswith(".py") else (last_file or "")
    return _safe_name(stem) or "workflow"


def plan_name(last_file: str, run_id: str | None = None) -> str:
    """兼容旧名：默认工单名（不再拼时间戳）。"""
    return _default_work_plan(last_file)
