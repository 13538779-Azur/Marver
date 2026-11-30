# -*- coding: utf-8 -*-
"""test_runner.py —— 单函数冒烟执行器（v1：单票、打印，不做 parquet/stats）

取函数的方式：registry 反查函数名 → 拿 path → import 模块 → getattr。
不查表定注册、不猜路径，函数名是唯一入口。
"""
from __future__ import annotations

import importlib
import json
import sys

import pandas as pd

from infra.contracts.registry import build
from infra.core import db


def load_func(func_name: str):
    """按函数名反查并加载：返回 (func, node)"""
    for n in build()["nodes"]:
        if n["func"] == func_name:
            mod = importlib.import_module(n["path"][:-3].replace("/", "."))
            fn = getattr(mod, func_name, None)
            if fn is None:
                raise RuntimeError(f"{n['path']} 里没有 {func_name}")
            return fn, n
    raise ValueError(f"未注册的函数: {func_name}")


def fetch_df(code: str):
    df = db.query(
        "SELECT * FROM User_daily WHERE code = %s ORDER BY date ASC",
        (code,), as_df=True)
    if df is None or df.empty:
        raise ValueError(f"User_daily 无 {code} 的数据")
    return df.reset_index(drop=True)


def fetch_float_share(code: str):
    r = db.query("SELECT float_share FROM 概要 WHERE pcode = %s LIMIT 1",
                 (code,), as_df=True)
    if r is None or r.empty or r.iloc[0]["float_share"] is None:
        return None
    return float(r.iloc[0]["float_share"])


def run(func_name: str, code: str, params: dict | None = None):
    fn, node = load_func(func_name)
    df = fetch_df(code)

    ctx = {"df": df, "code": code}
    fs = fetch_float_share(code)
    if fs is not None:
        ctx["float_share"] = fs

    out = fn(ctx, params or {})

    print(f"— {func_name} ({node['path']})")
    print(f"  slot={node['slot'] or '-'}  is_node={node['is_node']}")
    if not out:
        print("  ⚠️ 无结果（返回空）")
        return {}
    for k, v in out.items():
        if isinstance(v, (pd.DataFrame, list, dict)):
            print(f"  {k}: <{type(v).__name__}> {v if isinstance(v, (list, dict)) else '...'}")
        else:
            print(f"  {k}: {v}")
    return out


if __name__ == "__main__":
    func_name = sys.argv[1] if len(sys.argv) > 1 else "_anchor_d0"
    code = sys.argv[2] if len(sys.argv) > 2 else "000001"
    params = json.loads(sys.argv[3]) if len(sys.argv) > 3 else {}
    run(func_name, code, params)

def _jsonable(obj):
    """把算子产出压成可 JSON 直出的形态：日期转字符串，numpy 标量转内置类型。"""
    import datetime as _dt
    import numpy as _np

    if isinstance(obj, dict):
        return {k: _jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_jsonable(v) for v in obj]
    if isinstance(obj, (str, int, float, bool)) or obj is None:
        return obj
    if isinstance(obj, (_np.integer,)):
        return int(obj)
    if isinstance(obj, (_np.floating,)):
        return float(obj)
    if isinstance(obj, (_np.bool_,)):
        return bool(obj)
    if isinstance(obj, (pd.Timestamp, _dt.date, _dt.datetime)):
        return str(obj)
    return str(obj)



def load_params(group_name):
    """从 params 表读该组的全部参数（enabled=1），按 key 展开成 dict。"""
    rows = db.query(
        "SELECT `key`, param_json FROM params WHERE group_name = %s AND enabled = 1",
        (group_name,))
    out = {}
    for r in rows:
        try:
            out[r["key"]] = json.loads(r["param_json"])
        except Exception as e:
            print(f"⚠️ params {group_name}.{r['key']} 解析失败: {e}")
    return out

def run_chain(steps, code, params_map=None):
    """按顺序跑一串函数，把上游 emit 的字段并进 context。

    steps: [{"func": "_anchor_d0", "params": {...}}, ...]
    返回: [{"func","slot","path","output","ms"}, ...]
    """
    import time as _t

    ctx = {"df": fetch_df(code), "code": code}
    fs = fetch_float_share(code)
    if fs is not None:
        ctx["float_share"] = fs

    results = []
    for s in steps:
        name = s["func"]
        fn, node = load_func(name)
        params = load_params(node["file"].replace(".py", ""))
        params.update(s.get("params") or {})
        t0 = _t.perf_counter()
        out = fn(ctx, params) or {}
        ms = round((_t.perf_counter() - t0) * 1000, 1)
        results.append({
            "func": name,
            "slot": node["slot"],
            "path": node["path"],
            "output": _jsonable(out),
            "ms": ms,
        })
        if isinstance(out, dict):
            ctx.update(out)
    return results
