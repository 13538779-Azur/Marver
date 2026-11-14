# -*- coding: utf-8 -*-
"""asset_plan_writer.py —— 导出勾选的待修改项到 data/rebuild/asset_plan.json"""
import json
import os
from infra.core.paths import REBUILD_DIR

def write_asset_plan(items: list[dict]) -> str:
    """覆盖写入，不走表。items 每项含 category / file / func"""
    target = os.path.join(REBUILD_DIR, "asset_plan.json")
    payload = {"count": len(items), "items": items}
    with open(target, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return target