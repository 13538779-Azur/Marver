# -*- coding: utf-8 -*-
"""api_labels.py —— 标签板块出口（只解析参数 + 转调 processing.labels）

只暴露"定义域事实"，不出图表格式：
  GET  /api/labels/graph → { nodes, edges, rails, graph_excluded,
                            labels{key:{display,grade}}, def_version, problems }
rails 是每列口径（kind + 每档 seq/boundary/display/enabled），graph_excluded 列明不进图的异构 rail。
档位画在第几行（槽位）属于画布，由前端 slotOf 自己算；后端不复制画布词汇。
"""
from typing import Any, Dict

from fastapi import APIRouter, Query
from pydantic import BaseModel

from algorithm.labels.utils.volume_convert import turnover_convert
from algorithm.labels.utils.shadow_ratio_convert import shadow_ratio_convert
from processing import labels as label_svc

router = APIRouter()


@router.get("/api/labels/graph")
def labels_graph():
    try:
        return {"status": "success", "msg": "", "payload": label_svc.read_graph()}
    except ValueError as e:
        return {"status": "error", "msg": str(e)}
    except Exception as e:
        return {"status": "error", "msg": f"读取定义域失败: {e}"}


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
    """三组占比的合计约束：按定义域档位表算出每列放不下的档（理论边界，不做容差）。"""
    try:
        return {"status": "success", "msg": "",
                "payload": label_svc.ratio_blocked((req.payload or {}).get("selections") or {})}
    except ValueError as e:
        return {"status": "error", "msg": str(e)}


class LabelParamsSaveRequest(BaseModel):
    payload: Dict[str, Any]
    description: str = ""


@router.post("/api/labels/params")
def labels_save(req: LabelParamsSaveRequest):
    """保存标签定义：以文件为底做 merge，只覆盖 rows 的 param_num / enabled。"""
    r = label_svc.save_params(req.payload, req.description)
    return {"status": "success", "def_version": r.get("def_version"), "payload": r.get("payload")}
