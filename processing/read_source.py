# -*- coding: utf-8 -*-
"""read_source.py —— processing 的只读入口（行情 / 参数 / 股票池）

role: 只读二传手：把 db.query 与配置读取转给上层，不做任何数据拼接
not_do: 不拼表、不合并内存大对象、不写盘、不判业务
surface: fetch_df(code)；fetch_summary(code)；load_params(group_name)；params_of_func(func)；resolve_stock_input(mode, codes, filepath)
debt: resolve_stock_input 里带文件/目录解析，已超出"二传"；params 读取与 store 域的 latest_config 两套口径并存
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
    from infra.support.tools.store_domains import load_ops_params

    return (load_ops_params(func, _slot_of(func)) or {}).get("params") or {}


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
