# -*- coding: utf-8 -*-
"""Factory/common/business_mode.py —— 业务模式定义与校验"""
from infra.contracts.registry import register_verify

class BusinessMode:
    PREV_TEST = "prev_test"     # 前测（回溯视角，打标签）
    BACK_TEST = "back_test"     # 回测（历史沙盘模拟）
    FORE_CAST = "fore_cast"     # 预测（面向未来的概率预测）
    LIVE_TRADE = "live_trade"   # 实盘（真实环境执行）

# 当前系统运行模式（写死为前测）
CURRENT_MODE = BusinessMode.PREV_TEST


@register_verify(
    name="verify_business_mode",
    display_name="校验运行模式",
    category={"type": "function", "kind": "verify", "group": "business_mode"},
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
    
    if CURRENT_MODE != required:
        return {
            "is_mode_valid": False, 
            "mode_reason": f"当前模式 {CURRENT_MODE}，不满足要求 {required}"
        }
        
    return {"is_mode_valid": True, "mode_reason": "模式校验通过"}
