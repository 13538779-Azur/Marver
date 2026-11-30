# -*- coding: utf-8 -*-
"""api_labels.py —— 标签板块的只读出口。

只暴露"定义域事实"，不出图表格式：
  GET /api/labels/graph → { nodes, edges, rails, graph_excluded,
                            labels{key:{display,grade}}, def_version, problems }

rails 是每列口径（kind + 每档 seq/boundary/display/enabled），graph_excluded 列明不进图的异构 rail。
档位画在第几行（槽位）属于画布，由前端 slotOf 自己算；后端不复制画布词汇。
"""
from typing import Any, Dict
from fastapi import APIRouter, Query
from pydantic import BaseModel

from algorithm.labels import label_defs
from algorithm.labels.utils.volume_convert import turnover_convert
from algorithm.labels.utils.shadow_ratio_convert import shadow_ratio_convert, shadow_ratio_blocked
from infra.support.tools.store_local import latest_config, save_config

router = APIRouter()

CONFIG_NAME = "label_params"


@router.get("/api/labels/graph")
def labels_graph():
    try:
        raw = latest_config(CONFIG_NAME)
    except Exception as e:  # 文件缺失或格式坏
        return {"status": "error", "msg": f"读取定义域失败: {e}"}
    if not raw:
        return {"status": "error", "msg": "定义域为空，先做一次标签定义保存"}

    try:
        defs = label_defs.build(raw)
    except ValueError as e:
        return {"status": "error", "msg": str(e)}

    problems = label_defs.check(defs)
    g = label_defs.graph(defs)

    return {
        "status": "success",
        "msg": "",
        "payload": {
            "def_version": defs.get("def_version"),
            "nodes": g.get("nodes", []),
            "edges": g.get("edges", []),
            "rails": g.get("rails", []),
            "graph_excluded": g.get("graph_excluded", []),
            "families": g.get("families", {}),
            "labels": g.get("labels", {}),
            "problems": problems,
        },
    }


@router.get("/api/labels/convert/turnover")
def labels_convert_turnover(
    src: str = Query(..., description="dod | ma"),
    dst: str = Query(..., description="dod | ma"),
    v: float = Query(..., description="待换算的阈值"),
):
    """换手率两式互算（权威实现在 algorithm/labels/utils/volume_convert.py）。"""
    try:
        value = turnover_convert(v, src, dst)
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    return {"status": "success", "msg": "", "payload": {"value": value}}



class LabelParamsSaveRequest(BaseModel):
    payload: Dict[str, Any]
    description: str = ""


@router.post("/api/labels/params")
def labels_save(req: LabelParamsSaveRequest):
    """保存标签定义：以文件为底做 merge，只覆盖 rows 的 param_num / enabled。"""
    cur = (latest_config(CONFIG_NAME) or {}).get("payload") or {}
    merged = label_defs.merge(cur, req.payload)
    r = save_config(CONFIG_NAME, merged, req.description)
    return {"status": "success", "def_version": r.get("def_version"), "payload": merged}



@router.get("/api/labels/convert/shadow_ratio")
def labels_convert_shadow_ratio(
    body: float | None = Query(None),
    upper: float | None = Query(None),
    lower: float | None = Query(None),
):
    """实体 / 上影 / 下影占比的剩余上限（纯工具，权威实现见 labels/utils）。"""
    try:
        r = shadow_ratio_convert(body, upper, lower)
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    return {"status": "success", "msg": "", "payload": r}


class RatioBlockedRequest(BaseModel):
    payload: Dict[str, Any] = {}


@router.post("/api/labels/convert/ratio_blocked")
def labels_ratio_blocked(req: RatioBlockedRequest):
    """三组占比的合计约束：按定义域里的档位表算出每列放不下的档（理论边界，不做容差）。"""
    raw = latest_config(CONFIG_NAME) or {}
    groups = (raw.get("payload") or {}).get("groups") or []
    tiers = {
        g.get("name"): [
            {"tier": r.get("key"), "boundary": r.get("param_num")}
            for r in (g.get("rows") or [])
        ]
        for g in groups
    }
    try:
        payload = shadow_ratio_blocked((req.payload or {}).get("selections") or {}, tiers)
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    return {"status": "success", "msg": "", "payload": payload}
