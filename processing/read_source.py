# -*- coding: utf-8 -*-
"""read_source.py —— processing 的唯一只读入口（行情 / 参数 / 股票池）

只碰 db.query，不写任何东西。底层文件，改动频率低。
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
_STEM: dict[str, str] = {}  # 函数名 → 文件名（去 .py）；operator 一律用文件名


def _slot_of(func: str) -> str:
    """函数名 → 插槽名（契约 slot；为空就用文件名）。只扫一次，注册信息变了重启生效。"""
    if not _SLOT:
        from infra.contracts.registry import build

        for n in build()["nodes"]:
            f = n.get("func") or ""
            stem = os.path.basename(n.get("file") or "")
            stem = stem[:-3] if stem.endswith(".py") else stem
            _SLOT[f] = n.get("slot") or stem
            _STEM[f] = stem
    return _SLOT.get(func, "")


def _stem_of(func: str) -> str:
    """函数名 → 文件名（去 .py）。ops_params 的 operator 一律是文件名，不是函数名。"""
    _slot_of(func)  # 触发一次性扫描
    return _STEM.get(func, func)


def params_of_func(func: str) -> dict:
    """按函数名取本地参数（ops_params.jsonl），不读 params 表。"""
    from infra.support.tools.store_local import load_ops_params

    return (load_ops_params(_stem_of(func), _slot_of(func)) or {}).get("params") or {}


def resolve_stock_input(mode: str, codes=None, filepath=None) -> dict:
    """single / group / full_market → {"mode", "codes"}"""
    if mode == "full_market":
        rows = db.query("SELECT DISTINCT code FROM User_daily")
        return {"mode": "full_market",
                "codes": [str(r["code"]).strip() for r in rows if r["code"]]}

    if mode == "single":
        if not codes or len(codes) != 1:
            raise ValueError("❌ single 模式必须且只能提供一个 code")
        return {"mode": "single", "codes": [str(codes[0]).strip()]}

    if mode == "group":
        if not codes and filepath:
            if not os.path.exists(filepath):
                raise FileNotFoundError(f"❌ 找不到股票池文件: {filepath}")
            with open(filepath, "r", encoding="utf-8") as f:
                codes = [ln.strip() for ln in f if ln.strip() and not ln.startswith("#")]
        if not codes:
            raise ValueError("❌ group 模式必须提供 codes 列表或有效 filepath")
        return {"mode": "group", "codes": [str(c).strip() for c in codes]}

    raise ValueError(f"❌ 未知的输入模式: {mode}")
