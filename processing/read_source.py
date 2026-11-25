# -*- coding: utf-8 -*-
"""read_source.py —— processing 的唯一只读入口（行情 / 参数 / 股票池）

只碰 db.query，不写任何东西。底层文件，改动频率低。
追踪：每个取数点包 run_track.io("db")，记 table / 条件 / 行数 / 耗时，自动带 trace。
"""
from __future__ import annotations

import os

from infra.core import db
from infra.support.run_track import io


def fetch_df(code: str):
    """单票日线，列名与 User_daily 一致"""
    with io("db", table="User_daily", code=code):
        df = db.query(
            "SELECT * FROM User_daily WHERE code = %s ORDER BY date ASC",
            (code,), as_df=True,
        )
        if df is None or df.empty:
            raise ValueError(f"❌ User_daily 无 {code} 的数据")
    return df.reset_index(drop=True)


def load_params(group_name: str) -> dict:
    """params 表该组 enabled=1 的参数，param_json 解析成 Python 值"""
    import json

    with io("db", table="params", group=group_name):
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


def params_of_func(func: str) -> dict:
    """按函数名取表参数：组名 = 函数所在文件 stem（去掉 .py）"""
    from infra.contracts.registry import build

    with io("registry", func=func):
        stem = next((n["file"] for n in build()["nodes"] if n["func"] == func), None)
    return load_params(stem[:-3]) if stem else {}


def resolve_stock_input(mode: str, codes=None, filepath=None) -> dict:
    """single / group / full_market → {"mode", "codes"}"""
    if mode == "full_market":
        with io("db", table="User_daily", distinct="code"):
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
            with io("read", filepath):
                with open(filepath, "r", encoding="utf-8") as f:
                    codes = [ln.strip() for ln in f if ln.strip() and not ln.startswith("#")]
        if not codes:
            raise ValueError("❌ group 模式必须提供 codes 列表或有效 filepath")
        return {"mode": "group", "codes": [str(c).strip() for c in codes]}

    raise ValueError(f"❌ 未知的输入模式: {mode}")
