# Factory/contracts/registry.py

# 存放真实执行函数的字典
RUNTIME_REGISTRY = {}

def register_node(node_type: str):
    """
    装饰器：将 Python 函数注册到全局调度中心。
    注意：节点的说明书已全面迁移至数据库表 `node_catalog`，此处不再进行硬编码校验。
    """
    def decorator(func):
        if node_type in RUNTIME_REGISTRY:
            raise ValueError(f"❌ 节点冲突：{node_type} 已经被注册过了！")
            
        RUNTIME_REGISTRY[node_type] = func
        return func
    return decorator