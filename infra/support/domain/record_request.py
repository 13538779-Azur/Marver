# -*- coding: utf-8 -*-
"""record_request.py —— 记录表域二传手（兼容壳）

role: 通用 jsonl 记录的存/取/追加
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: save_records · load_records · append_record
debt: 待确认零调用后删除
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
from infra.support.domain._base import _ILLEGAL, _STATUS_MAP, _normalize_status, _clock, stamp, _safe_name, _default_work_plan, plan_name


def _record_path(name: str) -> str:
    return os.path.join(_ensure(STOCK_DIR), f"{_safe_name(name)}.json")


def save_records(name: str, rows) -> dict:
    rows = list(rows or [])
    _write(_record_path(name), rows)
    return {"name": name, "count": len(rows)}


def load_records(name: str) -> list:
    return _read(_record_path(name)) or []


def append_record(name: str, row: dict) -> dict:
    rows = load_records(name)
    rows.append(row)
    return save_records(name, rows)
