# -*- coding: utf-8 -*-
"""config_request.py —— 键值配置域二传手

role: 版本化 latest（label_params 这类非图纸配置）
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: config_versions · latest_config_path · save_config · latest_config
debt: CONFIG_DIR 复用 RUNS_DIR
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


CONFIG_DIR = RUNS_DIR


def _stamp_now() -> str:
    return make_timestamp()


def _config_dir(name: str) -> str:
    return os.path.join(CONFIG_DIR, _safe_name(name))


def config_versions(name: str) -> list[str]:
    base = _config_dir(name)
    if not os.path.isdir(base):
        return []
    files = [f for f in os.listdir(base) if f.endswith(".json") and f != "latest.json"]
    return sorted(files, key=lambda f: (os.path.getmtime(os.path.join(base, f)), f))


def latest_config_path(name: str) -> str | None:
    files = config_versions(name)
    return os.path.join(_config_dir(name), files[-1]) if files else None


def save_config(name: str, payload, description: str = "") -> dict:
    name = _safe_name(name)
    base = _ensure(_config_dir(name))
    def_version = f"{name}_{_stamp_now()}"
    body = {"name": name, "def_version": def_version,
            "description": description, "payload": payload}
    _write(os.path.join(base, f"{def_version}.json"), body)
    return {"def_version": def_version, "payload": payload}


def latest_config(name: str) -> dict:
    p = latest_config_path(name) or os.path.join(_config_dir(name), "latest.json")
    body = _read(p) or {}
    return {"def_version": body.get("def_version"), "payload": body.get("payload")}
