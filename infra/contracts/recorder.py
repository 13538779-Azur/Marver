# -*- coding: utf-8 -*-
"""recorder.py —— 命名台账

注册时把每个函数的字段提取出来，追加写 data/rebuild/naming.jsonl。
只记录事实：不判断、不去重、不阻断。规则化以后再从这里整理。
"""
from __future__ import annotations

import json
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "data" / "rebuild" / "naming.jsonl"


def _stamp() -> str:
    return time.strftime("%y%m%d_%H%M")


def _row(node: dict, ts: str) -> dict:
    c = node.get("contract")
    c = c if isinstance(c, dict) else {}
    def keys_of(v):
        return sorted(v.keys()) if isinstance(v, dict) else []

    return {
        "ts": ts,
        "path": node.get("path"),
        "type": node.get("type"),
        "group": node.get("group"),
        "func": node.get("func"),
        "slot": node.get("slot"),
        "emit": list(c.get("emit") or []),
        "emit_aux": list(c.get("emit_aux") or []),
        "params": keys_of(c.get("params")),
        "params_aux": keys_of(c.get("params_aux")),
        "calls": list(c.get("calls") or []),
        "depend_on": list(c.get("depend_on") or []),
    }


def record(nodes) -> int:
    """每个函数一条，append 追加。返回写入条数。"""
    if not nodes:
        return 0
    ts = _stamp()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("a", encoding="utf-8") as f:
        for n in nodes:
            f.write(json.dumps(_row(n, ts), ensure_ascii=False) + "\n")
    return len(nodes)
