# -*- coding: utf-8 -*-
"""plan_request.py —— 工单域二传手

role: 图纸的存/取/列/删（work_plan.jsonl）+ 签名去重 + latest
not_do: 不持写盘原语、不含计算与判断（原语在 infra.core.store_local）
surface: save_plan · load_plan · list_plans · delete_plan · save_module · latest_module
debt: latest.json 是死路径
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
from infra.support.domain.config_request import latest_config, save_config


def _plan_signature(nodes, edges) -> str:
    """工单内容签名：节点身份/类型/参数 + 连线；位置与选中态不参与。"""
    ns = []
    for n in (nodes or []):
        d = n.get("data") or {}
        ns.append([
            n.get("id"),
            d.get("type") or n.get("type"),
            d.get("params") or n.get("params") or {},
        ])
    es = sorted([[e.get("source"), e.get("target")] for e in (edges or [])])
    return json.dumps([sorted(ns, key=lambda x: str(x[0])), es],
                      ensure_ascii=False, sort_keys=True)


# ═══ 工单图纸（work_plan.jsonl） ═══
def save_plan(payload, name: str = "", last_file: str = "",
              run_id: str | None = None, description: str = "") -> dict:
    """追加一行工单快照；返回 {work_plan, work_plan_stamp, plan_name}。"""
    st = stamp(run_id) if run_id and len(stamp(run_id)) >= 9 else make_timestamp()
    wp = (_safe_name(name).lstrip("_") or _default_work_plan(last_file).lstrip("_"))
    payload = payload or {}
    row = {
        "work_plan": wp,
        "work_plan_stamp": st,
        "nodes": payload.get("nodes") or [],
        "edges": payload.get("edges") or [],
        "plan": payload.get("plan"),
        "labels": payload.get("labels") or [],
        "description": description,
        "created_at": _clock(),
        "status": "active",
    }
    # 内容未变（节点/参数/连线都一样）→ 不新增版本，直接复用
    prev = _latest_by_work_plan().get(wp)
    if prev and _plan_signature(prev.get("nodes"), prev.get("edges")) == \
            _plan_signature(row.get("nodes"), row.get("edges")):
        return {"work_plan": wp,
                "work_plan_stamp": prev.get("work_plan_stamp"),
                "plan_name": wp, "path": WORK_PLAN_FILE,
                "unchanged": True}

    _append_jsonl(WORK_PLAN_FILE, row)
    return {"work_plan": wp, "work_plan_stamp": st,
            "plan_name": wp, "path": WORK_PLAN_FILE}


def _work_plan_rows() -> list[dict]:
    return [r for r in _read_jsonl(WORK_PLAN_FILE) if r.get("status") != "deleted"]


def _latest_by_work_plan() -> dict[str, dict]:
    latest: dict[str, dict] = {}
    for r in _work_plan_rows():
        wp = r.get("work_plan")
        if not wp:
            continue
        cur = latest.get(wp)
        if cur is None or (r.get("work_plan_stamp") or "") >= (cur.get("work_plan_stamp") or ""):
            latest[wp] = r
    return latest


def load_plan(name: str) -> dict | None:
    """读该工单最新一版；返回体保留 payload 结构以便旧调用方直接取 nodes/edges。"""
    wp = _safe_name(name)
    row = _latest_by_work_plan().get(wp)
    if not row:
        return None
    return {
        "work_plan": row.get("work_plan"),
        "work_plan_stamp": row.get("work_plan_stamp"),
        "plan_name": row.get("work_plan"),
        "saved_at": row.get("created_at"),
        "created_at": row.get("created_at"),
        "description": row.get("description", ""),
        "payload": {
            "nodes": row.get("nodes") or [],
            "edges": row.get("edges") or [],
            "plan": row.get("plan"),
            "labels": row.get("labels") or [],
        },
    }


def list_plans() -> list[dict]:
    rows = []
    for wp, r in _latest_by_work_plan().items():
        rows.append({
            "work_plan": wp,
            "work_plan_stamp": r.get("work_plan_stamp"),
            "plan_name": wp,
            "created_at": r.get("created_at"),
            "saved_at": r.get("created_at"),
            "description": r.get("description", ""),
            "path": WORK_PLAN_FILE,
        })
    return sorted(rows, key=lambda r: r.get("work_plan_stamp") or "")


def delete_plan(name: str) -> dict:
    """软删一张工单：把它的所有行标成 deleted，整文件重写。"""
    wp = _safe_name(name)
    rows = _read_jsonl(WORK_PLAN_FILE)
    hit = 0
    for r in rows:
        if r.get("work_plan") == wp and r.get("status") != "deleted":
            r["status"] = "deleted"
            hit += 1
    if not hit:
        return {"work_plan": wp, "deleted": 0}
    _write_text(WORK_PLAN_FILE, "".join(
        json.dumps(r, ensure_ascii=False) + "\n" for r in rows))
    return {"work_plan": wp, "deleted": hit}


# 兼容旧名
def save_module(module: str, payload, description: str = "") -> dict:
    return save_config(module, payload, description)


def latest_module(module: str) -> dict:
    return latest_config(module)


# ═══ 股票池 / 记录表（未改动） ═══
