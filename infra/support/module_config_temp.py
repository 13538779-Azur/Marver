# -*- coding: utf-8 -*-
"""module_config_temp.py —— module_config 写入封装（临时）

职责：module_config 表的业务写入，含 JSON 浮点精度清洗。
待 module_config 模块正式成型后迁入其域内。
"""
import json
from infra.core import db


def _sanitize_json_floats(obj, precision=2):
    """递归清洗 JSON 对象中的浮点数，确保入库精度。"""
    if isinstance(obj, float):
        return round(obj, precision)
    if isinstance(obj, dict):
        return {k: _sanitize_json_floats(v, precision) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitize_json_floats(e, precision) for e in obj]
    return obj


def save_module_config(module: str, def_version: str, payload: dict, description: str = ""):
    """写入 module_config：精度清洗 → 序列化 → REPLACE INTO"""
    clean_payload = _sanitize_json_floats(payload, precision=2)
    payload_json = json.dumps(clean_payload, ensure_ascii=False)
    sql = "REPLACE INTO module_config (module, def_version, payload, description) VALUES (%s, %s, %s, %s)"
    db.execute(sql, (module, def_version, payload_json, description))
    return clean_payload
