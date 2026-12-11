# -*- coding: utf-8 -*-
"""table_request.py —— 读表域出口：业务表 → 内存，只做二传

role: 把 db.query 与配置读取转给上层，不做任何数据拼接
not_do: 不拼表、不合并内存大对象、不写盘、不判业务、不归一入参
surface: fetch_df(code)；fetch_dfs(codes)；fetch_summary(code)；fetch_summaries(codes)；fetch_rows(code, start, end)；fetch_codes()；load_params(group_name)；params_of_func(func)
debt: params 读取与 store 域 latest_config 两套口径并存
"""
from __future__ import annotations

import os

from infra.core import db


def fetch_df(code: str):
    """单票日线，列名与 User_daily 一致"""
    df = db.query(
        "SELECT * FROM User_daily WHERE code = %s ORDER BY date ASC",
        (code,), as_df=True,
    )
    if df is None or df.empty:
        raise ValueError(f"❌ User_daily 无 {code} 的数据")
    return df.reset_index(drop=True)


KLINE_COLS = ("code", "date", "open", "high", "low", "close")


def fetch_dfs(codes: list[str], cols=None) -> dict:
    """批量日线：一次查询取回多票，按 code 切成 dict[code -> df]（正序）。"""
    if not codes:
        return {}
    cols = tuple(cols or KLINE_COLS)
    marks = ", ".join(["%s"] * len(codes))
    df = db.query(
        f"SELECT {', '.join(f'`{c}`' for c in cols)} FROM User_daily "
        f"WHERE code IN ({marks}) ORDER BY code, date ASC",
        tuple(codes), as_df=True,
    )
    if df is None or df.empty:
        return {}
    df = df.reset_index(drop=True)
    df["code"] = df["code"].astype(str).str.strip()
    return {c: g.reset_index(drop=True) for c, g in df.groupby("code", sort=False)}


def fetch_summaries(codes: list[str]) -> dict:
    """批量概要：按 pcode 一次取回，返回 dict[code -> row]。"""
    if not codes:
        return {}
    marks = ", ".join(["%s"] * len(codes))
    rows = db.query(f"SELECT * FROM 概要 WHERE pcode IN ({marks})", tuple(codes)) or []
    return {str(r.get("pcode")).strip(): r for r in rows if r.get("pcode")}


def fetch_summary(code: str) -> dict:
    """概要表整行（pcode / float_share / ...），列名照 DB 原样。"""
    rows = db.query("SELECT * FROM 概要 WHERE pcode = %s LIMIT 1", (code,))
    return rows[0] if rows else {}


def load_params(group_name: str) -> dict:
    """params 表该组 enabled=1 的参数，param_json 解析成 Python 值"""
    import json

    rows = db.query(
        "SELECT `key`, param_json FROM params WHERE group_name = %s AND enabled = 1",
        (group_name,),
    )
    out = {}
    for r in rows:
        try:
            out[r["key"]] = json.loads(r["param_json"])
        except Exception as e:
            print(f"⚠️ params {group_name}.{r['key']} 解析失败: {e}")
    return out


_SLOT: dict[str, str] = {}


def _slot_of(func: str) -> str:
    """函数名 → 插槽名（契约 slot；为空就用文件名）。只扫一次，注册信息变了重启生效。"""
    if not _SLOT:
        from infra.contracts.registry import build

        for n in build()["nodes"]:
            stem = os.path.basename(n.get("file") or "")
            stem = stem[:-3] if stem.endswith(".py") else stem
            _SLOT[stem] = n.get("slot") or stem
    return _SLOT.get(func, "")


def params_of_func(func: str) -> dict:
    """按函数名取本地参数（ops_params.jsonl），不读 params 表。"""
    from infra.support.domain.ops_request import load_ops_params

    return (load_ops_params(func, _slot_of(func)) or {}).get("params") or {}


def fetch_rows(code: str, start: str = "", end: str = "") -> list[dict]:
    """单票日线整行（全部列），日期闭区间可选；无数据返回空列表。"""
    sql = "SELECT * FROM User_daily WHERE code = %s"
    args = [code]
    if start:
        sql += " AND date >= %s"
        args.append(start)
    if end:
        sql += " AND date <= %s"
        args.append(end)
    sql += " ORDER BY date ASC"
    return db.query(sql, tuple(args)) or []


def fetch_codes() -> list[str]:
    """全市场代码清单（User_daily 去重）。"""
    rows = db.query("SELECT DISTINCT code FROM User_daily") or []
    return [str(r["code"]).strip() for r in rows if r.get("code")]
