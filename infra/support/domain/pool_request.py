# -*- coding: utf-8 -*-
"""pool_request.py —— 股票池域二传手

role: 命名池 → 代码清单
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: pool_path · save_pool · load_pool · list_pools
debt: save_pool 绕过原语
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


# ═══ 股票池（未改动） ═══
def pool_path(name: str) -> str:
    return os.path.join(STOCK_DIR, f"{_safe_name(name)}.json")


def save_pool(name: str, codes: list[str]) -> dict:
    os.makedirs(STOCK_DIR, exist_ok=True)
    body = {
        "name": name,
        "updated_at": make_timestamp(),
        "codes": list(dict.fromkeys([c for c in codes if c])),
    }
    with open(pool_path(name), "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    return body


def load_pool(name: str) -> dict | None:
    return _read(pool_path(name))


def list_pools() -> list[dict]:
    rows = []
    for p in sorted(glob.glob(os.path.join(STOCK_DIR, "*.json")), key=os.path.getmtime):
        body = _read(p) or {}
        rows.append({
            "name": body.get("name", os.path.basename(p)[:-5]),
            "updated_at": body.get("updated_at"),
            "count": len(body.get("codes") or []),
        })
    return rows
