# -*- coding: utf-8 -*-
"""Factory/common/dag/engine.py —— DAG 拓扑排序与调度引擎"""
import json

# 修改函数签名，增加 initial_context 参数
def execute_dag(dag_json: dict, registry: dict, initial_context: dict = None) -> dict:
    """
    执行 DAG 并返回最终上下文。
    :param dag_json: 包含 nodes 和 edges 的字典
    :param registry: 算子注册表
    :param initial_context: 初始上下文（比如预先查好的 df）
    """
    nodes = dag_json.get("nodes", [])
    edges = dag_json.get("edges", [])
    
    # 1. 构建图结构：入度表和邻接表
    in_degree = {node["id"]: 0 for node in nodes}
    adj_list = {node["id"]: [] for node in nodes}
    node_map = {node["id"]: node for node in nodes}

    for edge in edges:
        source = edge["source"]
        target = edge["target"]
        adj_list[source].append(target)
        in_degree[target] += 1

    # 2. 找出起点（入度为 0）
    queue = [node_id for node_id, degree in in_degree.items() if degree == 0]
    
    if not queue and nodes:
        raise ValueError("❌ DAG 错误：图中有环，或者没有起点节点！")

    # 3. 执行上下文（全局大字典）
    context = initial_context or {}
    execution_order = []
    trace = []

    print("\n🚀 开始执行 DAG 流水线...")
    
    # 4. 开始调度
    while queue:
        current_id = queue.pop(0)
        execution_order.append(current_id)
        node_config = node_map[current_id]
        node_type = node_config["type"]
        params = node_config.get("params", {})

        # 从注册中心拿到真实函数
        func = registry.get(node_type)
        if not func:
            raise ValueError(f"❌ 未注册的算子类型: {node_type}")

        # 执行函数，返回输出字典
        outputs = func(context, params)

        # 把输出更新到全局上下文中
        if outputs:
            context.update(outputs)
            trace.append({"node_id": current_id, "type": node_type, "outputs": outputs})

        # 更新下游节点的入度
        for next_id in adj_list[current_id]:
            in_degree[next_id] -= 1
            if in_degree[next_id] == 0:
                queue.append(next_id)

    # 5. 校验是否完整执行
    if len(execution_order) != len(nodes):
        raise ValueError(f"❌ DAG 执行不完整，可能存在环！已执行: {execution_order}")

    print(f"🎉 执行完毕！顺序: {execution_order}")
    return {"context": context, "trace": trace}