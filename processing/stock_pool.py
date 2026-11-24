# -*- coding: utf-8 -*-
"""stock_pool.py —— 股票池：入参归一 + 案例池（本地存储）

入参归一：single / group / full_market → {"mode", "codes"}
案例池：原 case_stocks 表，暂改本地 data/case_stocks.json，
        DB 版实现以注释保留，存储路径晚点再定。
"""
import json
import os

import pandas as pd

from infra.core import db
from infra.core.paths import DATA_DIR

CASE_FILE = os.path.join(DATA_DIR, "case_stocks.json")


# ═══ 案例池（本地） ═══
def _read_cases():
    if not os.path.exists(CASE_FILE):
        return []
    with open(CASE_FILE, "r", encoding="utf-8") as f:
        try:
            return json.load(f)
        except json.JSONDecodeError:
            return []


def _write_cases(rows):
    os.makedirs(os.path.dirname(CASE_FILE), exist_ok=True)
    with open(CASE_FILE, "w", encoding="utf-8") as f:
        json.dump(rows, f, ensure_ascii=False, indent=2)


def add_case_stock(code, name, tag="default", note=""):
    """添加案例股票（已存在则更新名称和备注）"""
    rows = _read_cases()
    for r in rows:
        if r.get("code") == code and r.get("tag", "default") == tag:
            r["name"], r["note"] = name, note
            break
    else:
        rows.append({"code": code, "name": name, "tag": tag, "note": note})
    _write_cases(rows)
    return {"case": code, "tag": tag}


def list_case_stocks(tag=None):
    """案例列表（可按 tag 过滤）"""
    rows = _read_cases()
    if tag:
        rows = [r for r in rows if r.get("tag", "default") == tag]
    return pd.DataFrame(rows)


def remove_case_stock(code, tag="default"):
    rows = [r for r in _read_cases()
            if not (r.get("code") == code and r.get("tag", "default") == tag)]
    _write_cases(rows)
    return {"case": code, "tag": tag}


# 原 DB 版，等存储路径定下来再启用
# sql = "INSERT INTO case_stocks (code, name, tag, note) VALUES (%s,%s,%s,%s)
#        ON DUPLICATE KEY UPDATE name=VALUES(name), note=VALUES(note)"


# ═══ 入参归一 ═══
def resolve_stock_input(mode, codes=None, filepath=None) -> dict:
    """mode: single / group / full_market → {"mode", "codes"}"""
    if mode == "full_market":
        rows = db.query("SELECT DISTINCT code FROM User_daily")
        return {"mode": "full_market",
                "codes": [str(r['code']).strip() for r in rows if r['code']]}

    if mode == "single":
        if not codes or len(codes) != 1:
            raise ValueError("❌ single 模式必须且只能提供一个 code")
        return {"mode": "single", "codes": [str(codes[0]).strip()]}

    if mode == "group":
        if not codes and filepath:
            if not os.path.exists(filepath):
                raise FileNotFoundError(f"❌ 找不到股票池文件: {filepath}")
            with open(filepath, 'r', encoding='utf-8') as f:
                codes = [ln.strip() for ln in f if ln.strip() and not ln.startswith('#')]
        if not codes:
            raise ValueError("❌ group 模式必须提供 codes 列表或有效 filepath")
        return {"mode": "group", "codes": [str(c).strip() for c in codes]}

    raise ValueError(f"❌ 未知的输入模式: {mode}")
