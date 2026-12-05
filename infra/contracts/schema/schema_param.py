# -*- coding: utf-8 -*-
"""schema_param.py —— 契约 params → 前端字段描述

节点契约的 `params` / `params_aux` 是 {key: {type, default, desc}}，
面板与接口都从这里取字段，不各自解析。键序即显示顺序。
"""


def schema_param(params: dict) -> list:
    """{key: {type,default,desc}} → [{key, type, default, desc}]，保序。"""
    out = []
    for k, v in (params or {}).items():
        if isinstance(v, dict):
            out.append({"key": k, "type": v.get("type", "text"),
                        "default": v.get("default"), "desc": v.get("desc", "")})
        else:
            out.append({"key": k, "type": "text", "default": None, "desc": str(v)})
    return out
