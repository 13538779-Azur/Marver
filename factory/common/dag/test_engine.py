# -*- coding: utf-8 -*-
"""Factory/common/dag/test_engine.py —— DAG 引擎本地测试"""
import json
from Factory.common.dag.engine import execute_dag

# 1. Mock 算子定义
def fetch_data(context, params):
    code = params.get("code")
    print(f"  [执行] fetch_data: 拉取 {code}...")
    return {"df": {"code": code, "close": [10.0, 10.5, 11.2]}}

def find_d0(context, params):
    df = context.get("df")
    print(f"  [执行] find_d0: 拿到 {df['code']}，回溯 {params.get('n_back', 60)} 天...")
    return {"d0x_idx": 42}

def calc_vol_ratio(context, params):
    df = context.get("df")
    print(f"  [执行] calc_vol_ratio: 基于 {df['code']} 算量比...")
    return {"vol_ratio": 1.5}

def calc_rally(context, params):
    d0x_idx = context.get("d0x_idx")
    vol_ratio = context.get("vol_ratio")
    print(f"  [执行] calc_rally: D0x={d0x_idx}, 量比={vol_ratio}，算主升浪...")
    return {"rally_gain": 25.5}

# 2. 注册表
MOCK_REGISTRY = {
    "fetch_data": fetch_data,
    "find_d0": find_d0,
    "calc_vol_ratio": calc_vol_ratio,
    "calc_rally": calc_rally
}

if __name__ == "__main__":
    # 3. 构建测试 DAG 图（分叉与会师）
    dag_graph = {
        "nodes": [
            {"id": "n1", "type": "fetch_data", "params": {"code": "600272"}},
            {"id": "n2", "type": "find_d0", "params": {"n_back": 60}},
            {"id": "n4", "type": "calc_vol_ratio", "params": {}},
            {"id": "n3", "type": "calc_rally", "params": {}}
        ],
        "edges": [
            {"source": "n1", "target": "n2"},
            {"source": "n1", "target": "n4"},
            {"source": "n2", "target": "n3"},
            {"source": "n4", "target": "n3"}
        ]
    }
    
    # 4. 执行并打印最终结果
    final_context = execute_dag(dag_graph, MOCK_REGISTRY)
    print("\n📦 最终 Context:")
    print(json.dumps(final_context, indent=2, ensure_ascii=False))