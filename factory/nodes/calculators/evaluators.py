# Factory/nodes/calculators/evaluators.py

def get_zone(val, min_core, min_edge, max_core, max_edge):
    """底层判断：比较数值和阈值区间"""
    if val is None: return "adversarial"
    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_core is not None and val < min_core) or (max_core is not None and val > max_core):
        return "edge"
    return "main"

def standard_evaluation(field_name: str, val: float, params: dict) -> str:
    """
    标准评估：根据字段名，自动从 params 读取对应的 4 个阈值
    约定参数 key 为：{field_name}_min_core / min_edge / max_core / max_edge
    """
    min_core = params.get(f"{field_name}_min_core")
    min_edge = params.get(f"{field_name}_min_edge")
    max_core = params.get(f"{field_name}_max_core")
    max_edge = params.get(f"{field_name}_max_edge")
    
    return get_zone(val, min_core, min_edge, max_core, max_edge)