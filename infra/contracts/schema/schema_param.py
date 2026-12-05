# -*- coding: utf-8 -*-
"""schema_param.py —— params 结构校验

role: params 的统一校验出口：{type, default, desc} 三键与裸值判定
not_do: 不判路径、不判 slot、不判 emit（归 schema_calculator / schema_operator）
surface: schema_param(params) -> list
debt: 与两套 schema_* 的字段校验有重叠，尚未被它们统一调用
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
