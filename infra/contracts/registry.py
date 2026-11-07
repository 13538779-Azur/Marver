# -*- coding: utf-8 -*-
"""统一算子注册与资产登记中心"""

from infra.core import db
import json

# 内存注册表
CALC_REGISTRY = {}
CLASSIFY_REGISTRY = {}
VERIFY_REGISTRY = {}
EVALUATE_REGISTRY = {}

def _register_to_db(asset_type: str, name: str, display_name: str, category: str, inputs: list, outputs: list):
    """将注册信息写入数据库 asset_registry"""
    try:
        sql = """
            INSERT INTO asset_registry 
            (asset_type, `key`, display_name, category, dependencies, outputs, origin, version, is_active) 
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE 
                display_name = VALUES(display_name), 
                category = VALUES(category),
                dependencies = VALUES(dependencies),
                outputs = VALUES(outputs)
        """
        db.execute(sql, (
            asset_type, name, display_name, category, 
            json.dumps(inputs, ensure_ascii=False), 
            json.dumps(outputs, ensure_ascii=False), 
            "preset", 1, 1
        ))
    except Exception as e:
        print(f"❌ 注册 {name} 到 asset_registry 失败: {e}")

def _build_decorator(registry: dict, asset_type: str):
    def decorator(name: str, display_name: str = None, category: str = "", inputs: list = None, outputs: list = None):
        def register(func):
            inputs_list = inputs or []
            outputs_list = outputs or []
            display_name_str = display_name or name
            
            # 1. 存入内存
            registry[name] = {
                "func": func,
                "inputs": inputs_list,
                "outputs": outputs_list,
                "display_name": display_name_str,
                "category": category
            }
            
            # 2. 写入数据库（延迟加载，避免循环导入）
            _register_to_db(asset_type, name, display_name_str, category, inputs_list, outputs_list)
            
            return func
        return register
    return decorator

# 四类装饰器
register_calc = _build_decorator(CALC_REGISTRY, "function_calc")
register_classify = _build_decorator(CLASSIFY_REGISTRY, "function_classify")
register_verify = _build_decorator(VERIFY_REGISTRY, "function_verify")
register_evaluate = _build_decorator(EVALUATE_REGISTRY, "function_evaluate")

def get_function(asset_type: str, name: str):
    """统一获取函数入口"""
    if asset_type == "calc": return CALC_REGISTRY.get(name)
    if asset_type == "classify": return CLASSIFY_REGISTRY.get(name)
    if asset_type == "verify": return VERIFY_REGISTRY.get(name)
    if asset_type == "evaluate": return EVALUATE_REGISTRY.get(name)
    return None