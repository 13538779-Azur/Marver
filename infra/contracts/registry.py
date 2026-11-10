# -*- coding: utf-8 -*-
"""统一算子注册与资产登记中心"""
from infra.core import db
import json

# 内存注册表，分为四大类
CALC_REGISTRY = {}
CLASSIFY_REGISTRY = {}
VERIFY_REGISTRY = {}
EVALUATE_REGISTRY = {}
ACT_REGISTRY = {}

def _build_decorator(registry: dict, asset_type: str):
    def decorator(name: str, display_name: str = None, category: str = "", inputs: list = None, outputs: list = None):
        def register(func):
            inputs_list = inputs or []
            outputs_list = outputs or []
            display_name_str = display_name or name
            
            # 只存入内存，不写数据库
            registry[name] = {
                "func": func,
                "inputs": inputs_list,
                "outputs": outputs_list,
                "display_name": display_name_str,
                "category": category,
                "asset_type": asset_type
            }
            return func
        return register
    return decorator

# 四大类装饰器
register_calc = _build_decorator(CALC_REGISTRY, "function_calc")
register_classify = _build_decorator(CLASSIFY_REGISTRY, "function_classify")
register_verify = _build_decorator(VERIFY_REGISTRY, "function_verify")
register_evaluate = _build_decorator(EVALUATE_REGISTRY, "function_evaluate")
register_act = _build_decorator(ACT_REGISTRY, "function_act")

def get_function(asset_type: str, name: str):
    """统一获取函数入口（供 DAG 和 标签引擎调用）"""
    if asset_type == "calc": return CALC_REGISTRY.get(name)
    if asset_type == "classify": return CLASSIFY_REGISTRY.get(name)
    if asset_type == "verify": return VERIFY_REGISTRY.get(name)
    if asset_type == "evaluate": return EVALUATE_REGISTRY.get(name)
    if asset_type == "act": return ACT_REGISTRY.get(name)
    return None

def sync_registry_to_db():
    """将内存中的所有算子与数据库 asset_registry 进行全量对账"""
    print("🔄 开始同步资产台账 (asset_registry)...")
    
    all_registries = [
        ("function_calc", CALC_REGISTRY),
        ("function_classify", CLASSIFY_REGISTRY),
        ("function_verify", VERIFY_REGISTRY),
        ("function_evaluate", EVALUATE_REGISTRY),
        ("function_act", ACT_REGISTRY)
    ]
    
    # 1. 从数据库拉取当前所有活跃的函数资产
    rows = db.query("SELECT id, asset_type, `key`, version, display_name, category, dependencies, outputs FROM asset_registry WHERE asset_type LIKE 'function_%' AND is_active = 1", as_df=True)
    
    db_active = {}
    if rows is not None and not rows.empty:
        for _, r in rows.iterrows():
            k = (r["asset_type"], r["key"])
            db_active[k] = r
            
    memory_keys = set()
    
    # 2. 遍历内存，增量/更新
    for asset_type, reg in all_registries:
        for key, data in reg.items():
            memory_keys.add((asset_type, key))
            
            db_record = db_active.get((asset_type, key))
            inputs_json = json.dumps(data["inputs"], ensure_ascii=False)
            outputs_json = json.dumps(data["outputs"], ensure_ascii=False)
            
            if db_record is None:
                # 数据库没有，插入 v1
                sql = """
                    INSERT INTO asset_registry 
                    (asset_type, `key`, display_name, category, dependencies, outputs, origin, version, is_active) 
                    VALUES (%s, %s, %s, %s, %s, %s, 'preset', 1, 1)
                """
                db.execute(sql, (asset_type, key, data["display_name"], data["category"], inputs_json, outputs_json))
                print(f"  [+] 新增资产: {key}")
            else:
                # 数据库已有，对比变化
                db_inputs = json.loads(db_record["dependencies"]) if isinstance(db_record["dependencies"], str) else db_record["dependencies"]
                db_outputs = json.loads(db_record["outputs"]) if isinstance(db_record["outputs"], str) else db_record["outputs"]
                
                if db_inputs != data["inputs"] or db_outputs != data["outputs"]:
                    # 契约变了，升版本
                    db.execute("UPDATE asset_registry SET is_active = 0 WHERE id = %s", (db_record["id"],))
                    new_ver = int(db_record["version"]) + 1
                    sql = """
                        INSERT INTO asset_registry 
                        (asset_type, `key`, display_name, category, dependencies, outputs, origin, version, is_active) 
                        VALUES (%s, %s, %s, %s, %s, %s, 'preset', %s, 1)
                    """
                    db.execute(sql, (asset_type, key, data["display_name"], data["category"], inputs_json, outputs_json, new_ver))
                    print(f"  [↑] 契约变更，版本升级: {key} -> v{new_ver}")
                else:
                    # 契约没变，更新展示信息
                    db.execute("UPDATE asset_registry SET display_name = %s, category = %s WHERE id = %s", 
                               (data["display_name"], data["category"], db_record["id"]))
                    
    # 3. 处理废弃（在DB中活跃，但内存中已被删除的）
    for k, r in db_active.items():
        if k not in memory_keys:
            db.execute("UPDATE asset_registry SET is_active = 0 WHERE id = %s", (r["id"],))
            print(f"  [-] 废弃资产: {r['key']}")

    print("✅ 资产台账同步完成。")
