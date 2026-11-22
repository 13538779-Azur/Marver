# -*- coding: utf-8 -*-
"""store_hash.py —— 函数基准哈希（只写不判）

一份总表：data/rebuild/hashes.json
  {"functions": {"<函数名>": {"hash", "path", "contract", "updated_at"}}}

口径
  1 hash 单元 = 一个函数条目：输入是「函数名 + 8 个契约字段」，与路径无关
  2 索引键 = 函数名（全库唯一），换文件不改变它的 hash
  3 只在该函数"注册成功"那一刻写一条；其余时间不动
  4 只写不判：不比对、不报警、不判 drift（抬 active 时才拿它当基准）
  5 独立于 registry.json：那份是可删可重建的派生物，这份是跨时间的基准
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STORE = ROOT / "data" / "rebuild" / "hashes.json"


def func_hash(func: str, contract: dict) -> str:
    payload = json.dumps({"func": func, "contract": contract},
                         sort_keys=True, ensure_ascii=False, separators=(",", ":"))
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]


def load_all() -> dict:
    if not STORE.exists():
        return {"functions": {}}
    try:
        return json.loads(STORE.read_text(encoding="utf-8"))
    except Exception:
        return {"functions": {}}


def _write(obj: dict) -> Path:
    STORE.parent.mkdir(parents=True, exist_ok=True)
    tmp = STORE.with_name(STORE.name + ".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, STORE)
    return STORE


def register_batch(nodes: list, ts: str) -> dict:
    """把一批已完成装配的函数写入基准表。只写不判。

    返回 {"created", "unchanged", "updated", "path_moved"}
    """
    obj = load_all()
    funcs = obj.setdefault("functions", {})
    stat = {"created": 0, "unchanged": 0, "updated": 0, "path_moved": 0}

    for n in nodes:
        func, contract, path = n["func"], n["contract"], n["path"]
        h = func_hash(func, contract)
        old = funcs.get(func)

        if old is None:
            funcs[func] = {"hash": h, "path": path, "contract": contract, "updated_at": ts}
            stat["created"] += 1
        elif old.get("hash") == h:
            if old.get("path") != path:
                old["path"] = path
                stat["path_moved"] += 1
            stat["unchanged"] += 1
        else:
            funcs[func] = {"hash": h, "path": path, "contract": contract, "updated_at": ts}
            stat["updated"] += 1

    _write(obj)
    return stat


if __name__ == "__main__":
    from infra.contracts.registry import build
    from infra.contracts.tools.time_utils import make_timestamp

    reg = build()
    if reg["problems"]:
        print(f"! registry 有 {len(reg['problems'])} 处问题，只为装配成功的 {reg['func_count']} 个函数写基准")
    stat = register_batch(reg["nodes"], make_timestamp())
    print("基准表:", stat, "→", STORE)
