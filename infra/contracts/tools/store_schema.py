# -*- coding: utf-8 -*-
"""store_schema.py —— 契约存档（原件 + hash）

观察期状态：不接流程。只有"要把 draft 抬成 active"时才需要它，
现在没有认可版本这个概念，所以 registry / schema 都不调用它。

三个动作：save（首次/更新，更新前归档旧版） / load / compare
不做：连接数据库、改源文件、参与装配判定
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from infra.contracts.tools.diff import contract_hash, diff_contract

ROOT = Path(__file__).resolve().parents[2]
STORE = ROOT / "data" / "rebuild" / "contracts"
ARCHIVE = STORE / "archive"


def _key(algorithm_path: str) -> str:
    return algorithm_path.replace("/", "__").removesuffix(".py")


def _file(algorithm_path: str) -> Path:
    return STORE / (_key(algorithm_path) + ".json")


def load(algorithm_path: str) -> dict | None:
    f = _file(algorithm_path)
    if not f.exists():
        return None
    return json.loads(f.read_text(encoding="utf-8"))


def save(algorithm_path: str, contract: dict, ts: str) -> dict:
    f = _file(algorithm_path)
    old = load(algorithm_path)
    if old and old.get("hash") == contract_hash(contract):
        return {"action": "unchanged", "path": str(f)}

    if old:
        ARCHIVE.mkdir(parents=True, exist_ok=True)
        arc = ARCHIVE / f"{_key(algorithm_path)}.{old['hash'][:8]}.json"
        arc.write_text(json.dumps(old, ensure_ascii=False, indent=2), encoding="utf-8")

    f.parent.mkdir(parents=True, exist_ok=True)
    obj = {"algorithm": algorithm_path, "hash": contract_hash(contract),
           "contract": contract, "updated_at": ts}
    tmp = f.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, f)
    return {"action": "updated" if old else "created", "path": str(f)}


def compare(algorithm_path: str, contract: dict) -> dict:
    """不写盘，只判：存档与当前契约的差异"""
    old = load(algorithm_path)
    if not old:
        return {"known": False, "same": False, "reason": "无存档", "diff": None}
    h = contract_hash(contract)
    if h == old["hash"]:
        return {"known": True, "same": True, "hash": h, "diff": None}
    return {"known": True, "same": False, "hash": h,
            "diff": diff_contract(old["contract"], contract)}
