# Factory/nodes/calculators/standard_evaluator.py

def _compare_thresholds(val, min_core, min_edge, max_core, max_edge):
    """底层判别：比较数值和阈值区间"""
    if val is None: return "adversarial"
    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_core is not None and val < min_core) or (max_core is not None and val > max_core):
        return "edge"
    return "main"

def evaluate_zone(field_name: str, val: float, params: dict) -> str:
    """
    标准评价器：根据字段名读取阈值，评价所处区间（对抗/边缘/合理）
    """
    min_core = params.get(f"{field_name}_min_core")
    min_edge = params.get(f"{field_name}_min_edge")
    max_core = params.get(f"{field_name}_max_core")
    max_edge = params.get(f"{field_name}_max_edge")
    
    return _compare_thresholds(val, min_core, min_edge, max_core, max_edge)