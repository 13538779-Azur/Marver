# Factory/nodes/calculators/standard_evaluator.py
from infra.contracts.registry import register_evaluate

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
    标准评价器（纯函数）：根据字段名读取阈值，评价所处区间（对抗/边缘/合理）
    供其他算子内部直接调用。
    """
    min_core = params.get(f"{field_name}_min_core")
    min_edge = params.get(f"{field_name}_min_edge")
    max_core = params.get(f"{field_name}_max_core")
    max_edge = params.get(f"{field_name}_max_edge")
    
    return _compare_thresholds(val, min_core, min_edge, max_core, max_edge)


@register_evaluate(
    name="evaluate_zone",
    display_name="区间评价器",
    category={"type": "function", "kind": "evaluate", "group": "standard_evaluator"},
    inputs=["field_name", "val", "params"],
    outputs=["zone_status"]
)
def evaluate_zone_op(context: dict, params: dict) -> dict:
    """DAG 算子入口：从 context 取 field_name 和 val，评价区间"""
    field_name = context.get("field_name", "")
    val = context.get("val")
    if val is None:
        return {"zone_status": "adversarial"}
    
    zone = evaluate_zone(field_name, float(val), params)
    return {"zone_status": zone}
