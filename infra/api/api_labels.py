# -*- coding: utf-8 -*-
"""api_labels.py —— 标签板块的只读出口。

只暴露"定义域事实"，不出图表格式：
  GET /api/labels/graph → { nodes, edges, rails, slots, graph_excluded,
                            labels{key:{display,grade}}, def_version, problems }

rails 是每列口径（kind + 每档 seq/slot/boundary/display/enabled），slots 是 13 个档级槽，
graph_excluded 列明不进图的异构 rail。前端据此定位，不自解析档名，也不复制后端词汇。
"""
from fastapi import APIRouter

from algorithm.labels import label_defs, label_classify
from processing.store_local import latest_config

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

    labels_meta = {}
    for key, ld in (defs.get("labels") or {}).items():
        body = ld.get("rule")
        labels_meta[key] = {
            "display": ld.get("display"),
            "grade": label_classify.grade(body, defs) if isinstance(body, dict) else 0,
        }

    return {
        "status": "success",
        "msg": "",
        "payload": {
            "def_version": defs.get("def_version"),
            "nodes": g.get("nodes", []),
            "edges": g.get("edges", []),
            "rails": g.get("rails", []),
            "slots": g.get("slots", []),
            "graph_excluded": g.get("graph_excluded", []),
            "labels": labels_meta,
            "problems": problems,
        },
    }
