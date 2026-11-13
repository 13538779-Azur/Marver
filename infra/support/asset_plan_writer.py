# -*- coding: utf-8 -*-
"""asset_plan_writer.py —— 导出勾选的待修改项到 Marver/data/asset_plan.json"""
import json
from pathlib import Path

def _data_dir() -> Path:
    for p in Path(__file__).resolve().parents:
        cand = p / "data"
        if cand.is_dir() and (p / "calculators").is_dir():
            return cand
    raise RuntimeError("未找到 Marver/data/ 目录")

def write_asset_plan(items: list[dict]) -> Path:
    """覆盖写入，不走表。items 每项含 category / file / func"""
    target = _data_dir() / "asset_plan.json"
    payload = {"count": len(items), "items": items}
    target.write_text(
        json.dumps(payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return target