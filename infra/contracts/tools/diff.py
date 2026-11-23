# -*- coding: utf-8 -*-
"""diff.py —— 契约与算子的差异

两层：
1. 契约层 contract_hash / diff_contract —— 判"法律改没改"
2. 算子层 diff_impl —— 判"同一位置上的两个实现差在哪"

纯函数，不做 IO。
"""
from __future__ import annotations

import hashlib
import json


def normalize(contract: dict) -> str:
    """规范化：键排序、紧凑分隔符、不保留注释/空白"""
    return json.dumps(contract, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def contract_hash(contract: dict) -> str:
    return hashlib.sha1(normalize(contract).encode("utf-8")).hexdigest()


def diff_contract(old: dict, new: dict) -> dict:
    """契约层 diff：same / added / removed / changed"""
    o, n = old or {}, new or {}
    added = sorted(set(n) - set(o))
    removed = sorted(set(o) - set(n))
    changed = [
        {"key": k, "old": o[k], "new": n[k]}
        for k in sorted(set(o) & set(n))
        if normalize(o[k] if not isinstance(o[k], (dict, list)) else o[k])
           != normalize(n[k] if not isinstance(n[k], (dict, list)) else n[k])
    ]
    return {
        "same": not added and not removed and not changed,
        "hash_old": contract_hash(o),
        "hash_new": contract_hash(n),
        "added": added,
        "removed": removed,
        "changed": changed,
    }


def diff_impl(a: dict, b: dict) -> dict:
    """算子层 diff：只比 函数名 / emit 字段集 / params 键集"""
    def emit_of(c):
        return sorted(c.get("emit") or [])

    def params_of(c):
        return sorted((c.get("params") or {}).keys())

    ea, eb = emit_of(a), emit_of(b)
    pa, pb = params_of(a), params_of(b)
    return {
        "same_func": a.get("func") == b.get("func"),
        "emit_only_in_a": sorted(set(ea) - set(eb)),
        "emit_only_in_b": sorted(set(eb) - set(ea)),
        "emit_shared": sorted(set(ea) & set(eb)),
        "params_only_in_a": sorted(set(pa) - set(pb)),
        "params_only_in_b": sorted(set(pb) - set(pa)),
        "comparable": sorted(set(ea) & set(eb)) != [] ,
    }


if __name__ == "__main__":
    base = {"display_name": "寻找D0锚点", "slot": "anchor.d0", "status": "draft",
            "guard": "both", "params": {"segment_days": ["s1"]},
            "emit": ["d0_idx", "d0_date"], "rules": []}
    edited = dict(base, emit=["d0_idx", "d0_date", "d0_ma60"], status="active")
    print("同：", diff_contract(base, base)["same"])
    d = diff_contract(base, edited)
    print("改：", d["same"], d["changed"] and [c["key"] for c in d["changed"]])
    print("算子层：", diff_impl({"func": "find_d0", "emit": ["d0_idx", "d0_date"]},
                                {"func": "find_d1", "emit": ["d0_idx", "d0_ma60"]}))
