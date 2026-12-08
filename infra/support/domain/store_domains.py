# -*- coding: utf-8 -*-
"""store_domains.py —— 兼容壳（实体已按域切到 *_request，删前只做转发）

role: 把调用方的 import 原样转发到 7 个域文件 + 暂留资产段
not_do: 不含任何实现；调用方全部切换后本文件删除
surface: 与原文件同名同签名，逐域 re-export
debt: 资产段暂留此处，待并入 asset 域
"""
from __future__ import annotations

import os

from infra.core.paths import REBUILD_DIR
from infra.core.paths import PROBLEM_FILE as FRONTEND_PROBLEM_FILE
from infra.core.store_local import _read, _read_text, _write, _write_text

from infra.support.domain._base import (
    _ILLEGAL, _STATUS_MAP, _normalize_status, _clock, stamp, _safe_name,
    _default_work_plan, plan_name,
)
from infra.support.domain.plan_request import (
    _plan_signature, _work_plan_rows, _latest_by_work_plan,
    save_plan, load_plan, list_plans, delete_plan, save_module, latest_module,
)
from infra.support.domain.record_request import (
    _record_path, save_records, load_records, append_record,
)
from infra.support.domain.run_request import (
    run_dir, save_run, save_run_batch, load_run_latest,
)
from infra.support.domain.config_request import (
    CONFIG_DIR, _stamp_now, _config_dir, config_versions, latest_config_path,
    save_config, latest_config,
)
from infra.support.domain.pool_request import (
    pool_path, save_pool, load_pool, list_pools,
)
from infra.support.domain.ops_request import (
    _ops_rows, save_ops_params, load_ops_params, list_ops_params,
)


# ═══ 资产域：扫描事实与扫描状态条（暂留） ═══
OVERVIEW_FILE = os.path.join(REBUILD_DIR, "overview.json")
SCAN_LOG_FILE = os.path.join(REBUILD_DIR, "scan.log")
ARCHITECT_FILE = os.path.join(REBUILD_DIR, "architect.json")


def save_overview(obj: dict) -> str:
    return _write(OVERVIEW_FILE, obj)


def load_overview() -> dict | None:
    return _read(OVERVIEW_FILE)


def _scan_line(files: int, errors) -> str:
    return f"{_clock()}  files={files}  errors={'-' if errors is None else errors}"


def append_scan_log(files: int, errors=None) -> str:
    rows = [l for l in _read_text(SCAN_LOG_FILE).split("\n") if l.strip()]
    rows.append(_scan_line(files, errors))
    return _write_text(SCAN_LOG_FILE, "\n".join(rows) + "\n")


def rewrite_scan_log(files: int, errors: int) -> str:
    rows = [l for l in _read_text(SCAN_LOG_FILE).split("\n") if l.strip()]
    line = _scan_line(files, errors)
    if rows:
        rows[-1] = line
    else:
        rows = [line]
    return _write_text(SCAN_LOG_FILE, "\n".join(rows) + "\n")


def save_architect(obj: dict) -> str:
    return _write(ARCHITECT_FILE, obj)


def load_architect() -> dict | None:
    return _read(ARCHITECT_FILE)


def load_frontend_problem() -> dict:
    return _read(FRONTEND_PROBLEM_FILE) or {}
