# -*- coding: utf-8 -*-
"""统一算子注册与资产登记中心"""
from infra.core import db
import json
import pkgutil
import importlib

# 内存注册表，分为四大类
CALC_REGISTRY = {}
CLASSIFY_REGISTRY = {}
VERIFY_REGISTRY = {}
EVALUATE_REGISTRY = {}
ACT_REGISTRY = {}

# 全局追踪，用于内存级防呆
_ALL_REGISTRIES = [CALC_REGISTRY, CLASSIFY_REGISTRY, VERIFY_REGISTRY, EVALUATE_REGISTRY, ACT_REGISTRY]
_GLOBAL_OUTPUTS = {}  # {output_name: func_name}

def _build_decorator(registry: dict):
    def decorator(name: str, display_name: str = None, category: dict = None, inputs: list = None, outputs: list = None):
        def register(func):
            inputs_list = inputs or []
            outputs_list = outputs or []
            display_name_str = display_name or name
            cat = category or {}
            
            # 防呆 1：同名函数（跨所有 registry）
            for reg in _ALL_REGISTRIES:
                if name in reg:
                    raise ValueError(
                        f"❌ 重复注册函数名: '{name}' 已存在于 {reg is CALC_REGISTRY and 'CALC' or 'OTHER'}_REGISTRY，拒绝启动。"
                    )
            
            # 防呆 2：输出字段撞名
            for out in outputs_list:
                if out in _GLOBAL_OUTPUTS:
                    raise ValueError(
                        f"❌ 输出字段冲突: '{out}' 已被函数 '{_GLOBAL_OUTPUTS[out]}' 声明，函数 '{name}' 不能重复声明。"
                    )
            
            # 注册
            registry[name] = {
                "func": func,
                "inputs": inputs_list,
                "outputs": outputs_list,
                "display_name": display_name_str,
                "asset_type": cat.get("type", "function"),
                "asset_kind": cat.get("kind", "calculate"),
                "asset_group": cat.get("group")
            }
            
            # 登记 outputs
            for out in outputs_list:
                _GLOBAL_OUTPUTS[out] = name
                
            return func
        return register
    return decorator

# 四大类装饰器
register_calc = _build_decorator(CALC_REGISTRY)
register_classify = _build_decorator(CLASSIFY_REGISTRY)
register_verify = _build_decorator(VERIFY_REGISTRY)
register_evaluate = _build_decorator(EVALUATE_REGISTRY)
register_act = _build_decorator(ACT_REGISTRY)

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
        CALC_REGISTRY, CLASSIFY_REGISTRY, VERIFY_REGISTRY, EVALUATE_REGISTRY, ACT_REGISTRY
    ]
    
    # 1. 从数据库拉取当前所有活跃的函数资产
    rows = db.query("SELECT id, asset_type, asset_kind, `key`, version, display_name, asset_group, dependencies, outputs FROM asset_registry WHERE asset_type='function' AND is_active = 1", as_df=True)
    
    db_active = {}
    if rows is not None and not rows.empty:
        for _, r in rows.iterrows():
            k = (r["asset_kind"], r["key"])
            db_active[k] = r
            
    memory_keys = set()
    
    def _load_json(v):
        if v is None: return None
        if isinstance(v, str):
            try: return json.loads(v)
            except: return v
        return v
    
    def _dump_json(v):
        if v is None: return None
        return json.dumps(v, ensure_ascii=False)
    
    # 2. 遍历内存，增量/更新
    for reg in all_registries:
        for key, data in reg.items():
            asset_kind = data["asset_kind"]
            memory_keys.add((asset_kind, key))
            
            db_record = db_active.get((asset_kind, key))
            inputs_json = _dump_json(data["inputs"])
            outputs_json = _dump_json(data["outputs"])
            asset_group_json = _dump_json(data["asset_group"])
            
            if db_record is None:
                # 检查是否有同名废弃记录（is_active=0）
                dead_rows = db.query(
                    "SELECT id FROM asset_registry WHERE asset_type='function' AND asset_kind=%s AND `key`=%s AND is_active=0 ORDER BY version DESC LIMIT 1",
                    (asset_kind, key), as_df=True)
                if dead_rows is not None and not dead_rows.empty:
                    db.execute(
                        "UPDATE asset_registry SET is_active=1, display_name=%s, asset_group=%s, dependencies=%s, outputs=%s WHERE id=%s",
                        (data["display_name"], asset_group_json, inputs_json, outputs_json, dead_rows['id'].iloc[0]))
                    print(f"  [↑] 复活资产: {asset_kind}/{key}")
                else:
                    # 数据库没有，插入 v1
                    sql = """
                        INSERT INTO asset_registry 
                        (asset_type, asset_kind, `key`, display_name, asset_group, dependencies, outputs, origin, version, is_active) 
                        VALUES (%s, %s, %s, %s, %s, %s, %s, 'preset', 1, 1)
                    """
                    db.execute(sql, (data["asset_type"], asset_kind, key, data["display_name"], asset_group_json, inputs_json, outputs_json))
                    print(f"  [+] 新增资产: {asset_kind}/{key}")
            else:
                # 数据库已有，对比变化
                db_inputs = _load_json(db_record["dependencies"])
                db_outputs = _load_json(db_record["outputs"])
                db_group = _load_json(db_record["asset_group"])
                
                if db_inputs != data["inputs"] or db_outputs != data["outputs"]:
                    # 契约变了，升版本
                    db.execute("UPDATE asset_registry SET is_active = 0 WHERE id = %s", (db_record["id"],))
                    new_ver = int(db_record["version"]) + 1
                    sql = """
                        INSERT INTO asset_registry 
                        (asset_type, asset_kind, `key`, display_name, asset_group, dependencies, outputs, origin, version, is_active) 
                        VALUES (%s, %s, %s, %s, %s, %s, %s, 'preset', %s, 1)
                    """
                    db.execute(sql, (data["asset_type"], asset_kind, key, data["display_name"], asset_group_json, inputs_json, outputs_json, new_ver))
                    print(f"  [↑] 契约变更，版本升级: {asset_kind}/{key} -> v{new_ver}")
                else:
                    # 契约没变，原地更新展示信息和分组
                    db.execute("UPDATE asset_registry SET display_name = %s, asset_group = %s WHERE id = %s", 
                               (data["display_name"], asset_group_json, db_record["id"]))
                    
    # 3. 处理废弃（在DB中活跃，但内存中已被删除的）
    for k, r in db_active.items():
        if k not in memory_keys:
            db.execute("UPDATE asset_registry SET is_active = 0 WHERE id = %s", (r["id"],))
            print(f"  [-] 废弃资产: {r['key']}")

    print("✅ 资产台账同步完成。")


def auto_load_all_calculators():
    """自动扫描并导入 factory 下所有的计算与动作模块，触发装饰器注册"""
    import factory
    for module_info in pkgutil.walk_packages(factory.__path__, factory.__name__ + "."):
        if ".archive" in module_info.name or ".tests" in module_info.name or "factory.process.rally" in module_info.name:
            continue
        try:
            importlib.import_module(module_info.name)
        except Exception as e:
            print(f"⚠️ 自动加载模块 {module_info.name} 失败: {e}")
    print("✅ 全量资产自动扫描完毕。")
