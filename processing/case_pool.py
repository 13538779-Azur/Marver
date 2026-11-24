# -*- coding: utf-8 -*-
"""case_pool.py —— 案例池（业务层，读写全经 store_local）"""
from __future__ import annotations

import pandas as pd

from processing import store_local

NAME = "case_stocks"


def add_case_stock(code: str, name: str, tag: str = "default", note: str = "") -> dict:
    rows = store_local.load_records(NAME)
    for r in rows:
        if r.get("code") == code and r.get("tag", "default") == tag:
            r["name"], r["note"] = name, note
            break
    else:
        rows.append({"code": code, "name": name, "tag": tag, "note": note})
    store_local.save_records(NAME, rows)
    return {"case": code, "tag": tag}


def list_case_stocks(tag: str | None = None):
    rows = store_local.load_records(NAME)
    if tag:
        rows = [r for r in rows if r.get("tag", "default") == tag]
    return pd.DataFrame(rows)


def remove_case_stock(code: str, tag: str = "default") -> dict:
    rows = [r for r in store_local.load_records(NAME)
            if not (r.get("code") == code and r.get("tag", "default") == tag)]
    store_local.save_records(NAME, rows)
    return {"case": code, "tag": tag}
