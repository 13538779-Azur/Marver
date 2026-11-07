# -*- coding: utf-8 -*-
"""verify_business_mode.py —— 业务运行模式校验"""
from infra.contracts.registry import register_verify
from factory.common.business_mode import CURRENT_MODE, BusinessMode

@register_verify(
    name="verify_business_mode",
    display_name="校验运行模式",
    category="流程守卫",
    inputs=[],
    outputs=["is_mode_valid", "mode_reason"]
)
def verify_business_mode(context: dict, params: dict) -> dict:
    """
    校验当前系统运行模式是否满足 DAG 要求。
    参数：
      required_mode: 例如 "PREV_TEST"
    """
    required = params.get("required_mode")
    if not required:
        return {"is_mode_valid": True, "mode_reason": "未指定模式要求，默认放行"}
    
    if CURRENT_MODE.name != required:
        return {
            "is_mode_valid": False, 
            "mode_reason": f"当前模式 {CURRENT_MODE.name}，不满足要求 {required}"
        }
        
    return {"is_mode_valid": True, "mode_reason": "模式校验通过"}
