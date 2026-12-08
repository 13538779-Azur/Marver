# -*- coding: utf-8 -*-
"""asset_request.py —— 资产域二传手（扫描事实与状态条）

role: overview.json / scan.log / architect.json / frontend_problem 的存与取
not_do: 不扫描、不判契约、不算差异（在 infra.support.asset_rebuild / split_join）
surface: save_overview · load_overview · append_scan_log · rewrite_scan_log · save_architect · load_architect · load_frontend_problem
debt: 与 asset_rebuild（构建）相邻，本文件只管落盘读写
"""
from __future__ import annotations

import os

from infra.core.paths import REBUILD_DIR
from infra.core.paths import PROBLEM_FILE as FRONTEND_PROBLEM_FILE
from infra.core.store_local import _read, _read_text, _write, _write_text
from infra.support.domain._base import _clock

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
