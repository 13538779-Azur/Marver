"""recorder.py —— 命名台账（快照）

role: 命名台账：把本次 build 的算子全貌写成 naming.json 快照（只记事实）
not_do: 不判断、不去重、不阻断；不做增量与版本，每次全量覆盖
surface: record(nodes) -> dict
debt: 写盘仍在本文件（按分工应走 infra/core/store_local）；registry.build 里仍以副作用方式调用
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path

from infra.core.paths import NAMING_FILE

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = Path(NAMING_FILE)


def _stamp() -> str:
    return time.strftime("%y%m%d_%H%M")


def _emit_keys(v) -> list:
    """产出列记键名；兼容旧的字符串写法。"""
    out = []
    for it in (v or []):
        if isinstance(it, dict):
            k = it.get("key")
            if isinstance(k, str) and k:
                out.append(k)
        elif isinstance(it, str):
            out.append(it)
    return out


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
        "emit": _emit_keys(c.get("emit")),
        "emit_aux": _emit_keys(c.get("emit_aux")),
        "params": keys_of(c.get("params")),
        "params_aux": keys_of(c.get("params_aux")),
        "calls": list(c.get("calls") or []),
        "depend_on": list(c.get("depend_on") or []),
        "flow_verify": c.get("flow_verify"),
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
