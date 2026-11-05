# Factory/contracts/registry.py
from Factory.contracts.node_specs import NODE_SPECS

# 存放真实执行函数的字典
RUNTIME_REGISTRY = {}

def register_node(node_type: str):
    """装饰器：把 Python 函数和 node_specs 里的名字绑定"""
    def decorator(func):
        if node_type not in NODE_SPECS:
            raise ValueError(f"❌ 节点 {node_type} 没有在 node_specs.py 中定义说明书！")
        RUNTIME_REGISTRY[node_type] = func
        return func
    return decorator