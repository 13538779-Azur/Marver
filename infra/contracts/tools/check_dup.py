# -*- coding: utf-8 -*-
"""check_dup.py —— 全库署名键重名普查

只统计，不拦、不改、不进装配流程。等体系成熟后再追加进 registry 或 schema。

判据：函数名全库唯一。查重只看"定义"（json 键），引用（import）不计。
"""
from __future__ import annotations

import sys
from pathlib import Path

from infra.contracts.registry import read_file
from infra.contracts.tools.scan_local import scan_local

ROOT = Path(__file__).resolve().parents[3]
PREFIX = "algorithm/"


def collect() -> dict:
    """{署名键: [出处路径, ...]}"""
    owner: dict = {}
    for item in scan_local()["files"]:
        rel = item["path"]
        if not rel.startswith(PREFIX) or not rel.endswith(".py"):
            continue
        stem = rel.rsplit("/", 1)[-1]
        if stem == "__init__.py" or stem.startswith("_"):
            continue
        obj, _names, _problems = read_file(ROOT / rel)
        if not isinstance(obj, dict):
            continue
        for key in obj:
            owner.setdefault(key, []).append(rel)
    return owner


def report(owner: dict) -> int:
    total_decl = sum(len(v) for v in owner.values())
    dup = {k: v for k, v in owner.items() if len(v) > 1}
    print(f"署名键 {len(owner)} 个，出处 {total_decl} 处，重名 {len(dup)} 个")
    for key in sorted(dup):
        print(f"  {key}")
        for path in dup[key]:
            print(f"    {path}")
    if not dup:
        print("  无重名")
    return len(dup)


if __name__ == "__main__":
    n = report(collect())
    sys.exit(1 if n else 0)
