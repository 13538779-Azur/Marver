# -*- coding: utf-8 -*-
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
import namidb
from Infra.core import loader

# 引入步骤算子
from Factory.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.R2_Mark_Anchors.step02_find_d1 import step02_find_d1
from Factory.R2_Mark_Anchors.step05_find_d5 import step05_find_d5

app = FastAPI(title="Marver Local Graph API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 内存暂存自定义标签
NODE_CUSTOM_LABELS = {}

class LabelUpdate(BaseModel):
    node_id: str
    label: str

@app.post("/api/graph/update_node")
async def update_node_label(req: LabelUpdate):
    NODE_CUSTOM_LABELS[req.node_id] = req.label
    return {"status": "success", "msg": "标签已更新"}

@app.get("/api/graph/anchors")
async def get_anchor_graph(code: str):
    try:
        df = loader.query(f"SELECT 日期, 最高, 最低, 收盘, MA60, 换手率TR FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
        if df.empty:
            return {"status": "error", "msg": "股票无数据"}
        
        df = df.reset_index(drop=True)
        context = {'df': df, 'features': {}}
        
        context['features'].update(step01_find_d0(context, {})['features'])
        context['features'].update(step02_find_d1(context, {})['features'])
        context['features'].update(step05_find_d5(context, {})['features'])
        
        db = namidb.Client('memory://demo')
        db.cypher(f"CREATE (s:Stock {{id: '{code}', name: '{code}', type: 'Stock'}})")
        
        stock_label = NODE_CUSTOM_LABELS.get(code, '')
        stock_name = f"{code}\n[{stock_label}]" if stock_label else code
        
        nodes = [{"id": code, "name": stock_name, "category": 0, "symbolSize": 50}]
        links = []
        
        anchors = [
            ("D0", "d0_date", 1),
            ("D1", "d1_date", 2),
            ("D5", "d5_date", 3)
        ]
        
        for name, key, cat in anchors:
            date_val = context['features'].get(key)
            if date_val:
                node_id = f"{code}_{name}"
                db.cypher(f"""
                    MATCH (s:Stock {{id: '{code}'}})
                    CREATE (d:Anchor {{id: '{node_id}', name: '{date_val}', type: '{name}'}})
                    CREATE (s)-[:HAS_{name}]->(d)
                """)
                
                custom_label = NODE_CUSTOM_LABELS.get(node_id, '')
                display_name = f"{name}\n{date_val}"
                if custom_label:
                    display_name += f"\n[{custom_label}]"
                
                nodes.append({"id": node_id, "name": display_name, "category": cat, "symbolSize": 30})
                links.append({"source": code, "target": node_id, "value": f"HAS_{name}"})
        
        return {
            "status": "success",
            "data": {
                "nodes": nodes,
                "links": links
            }
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        return {"status": "error", "msg": str(e)}
