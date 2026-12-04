"""recorder.py —— 命名台账（快照）

机制 1：全量最新。每次 build 用当前全貌覆盖 data/rebuild/naming.json，
写 tmp 再 os.replace，和 registry.json 同一写法。不追加、不版本。
只记录事实：不判断、不去重、不阻断。
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "data" / "rebuild" / "naming.json"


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


def record(nodes) -> dict:
    """每个函数一行，整批覆盖成一份快照。返回写入结果。"""
    if not nodes:
        return {"count": 0, "path": str(OUTPUT)}

    ts = _stamp()
    rows = [_row(n, ts) for n in nodes]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    tmp = OUTPUT.with_name(OUTPUT.name + ".tmp")
    tmp.write_text(
        json.dumps({"generated_at": ts, "count": len(rows), "rows": rows},
                   ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    os.replace(tmp, OUTPUT)
    return {"count": len(rows), "path": str(OUTPUT)}
