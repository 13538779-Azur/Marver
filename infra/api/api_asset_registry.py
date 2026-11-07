# -*- coding: utf-8 -*-
"""api_asset_registry.py —— 数据资产台账读取接口"""
from fastapi import APIRouter
from infra.core import db

router = APIRouter()

@router.get("/api/assets/nodes")
async def get_available_nodes():
    """获取可用于 DAG 编排的节点列表"""
    try:
        # 目前拉取 calc 和 evaluate 类，后续如果 DAG 支持 verify 和 classify，再放开
        sql = """
            SELECT `key`, display_name, category, dependencies, outputs, version, `schema`
            FROM asset_registry 
            WHERE asset_type IN ('function_calc', 'function_evaluate')
              AND is_active = 1
            ORDER BY category, id
        """
        rows = db.query(sql, as_df=True)
        
        if rows is None or rows.empty:
            return {"status": "success", "nodes": []}
            
        # 处理一下 JSON 字段
        import json
        def parse_json(val):
            if isinstance(val, str):
                return json.loads(val)
            return val or []
            
        nodes = []
        for _, r in rows.iterrows():
            nodes.append({
                "key": r["key"],
                "display_name": r["display_name"],
                "category": r["category"],
                "inputs": parse_json(r["dependencies"]),
                "outputs": parse_json(r["outputs"]),
                "schema": parse_json(r["schema"]),
            })
            
        return {"status": "success", "nodes": nodes}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/assets/all")
async def get_all_assets():
    """获取系统所有的数据资产（函数、标签、字段等），用于数据资产页展示"""
    try:
        sql = """
            SELECT id, asset_type, `key`, display_name, category, dependencies, outputs, origin, version, is_active
            FROM asset_registry 
            ORDER BY asset_type, category, id
        """
        rows = db.query(sql, as_df=True)
        
        if rows is None or rows.empty:
            return {"status": "success", "assets": []}
            
        import json
        def parse_json(val):
            if isinstance(val, str):
                return json.loads(val)
            return val or []
            
        assets = []
        for _, r in rows.iterrows():
            assets.append({
                "id": r["id"],
                "asset_type": r["asset_type"],
                "key": r["key"],
                "display_name": r["display_name"],
                "category": r["category"],
                "dependencies": parse_json(r["dependencies"]),
                "outputs": parse_json(r["outputs"]),
                "origin": r["origin"],
                "version": r["version"],
                "is_active": int(r["is_active"]),
            })
            
        return {"status": "success", "assets": assets}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
