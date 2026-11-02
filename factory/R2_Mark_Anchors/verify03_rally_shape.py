# -*- coding: utf-8 -*-
"""verify03_rally_shape.py —— 主升浪形态评价（归类为 tags 标签）"""
import pandas as pd
from Factory.common.registry import register_operator, register_outputs
from Infra.coordinate.business_mode import CURRENT_MODE, BusinessMode

@register_operator("verify_rally_shape")
@register_outputs(["rally_shape", "has_rally_shape"])
def verify_rally_shape(context: dict, params: dict) -> dict:
    # 1. 模式守卫
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ verify_rally_shape 仅限前测模式，当前: {CURRENT_MODE}")

    # 2. 数据守卫
    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")
    d5_idx = context.get("features", {}).get("d5_idx")

    if df is None or df.empty or d0_idx is None or d5_idx is None:
        raise ValueError("❌ 没数据：df为空或d0_idx/d5_idx未就绪")

    # 3. 大类守卫（当前仅处理 V_reversal）
    main_class = context.get("features", {}).get("main_class")
    if main_class != "V_reversal":
        raise ValueError(f"❌ 算子不匹配：本函数仅供 V_reversal，当前大类为 {main_class}")

    # =========================================
    # TODO: 实现 rally_shape 的具体判定逻辑
    # 枚举值：
    # "consecutive_board" (连板)
    # "box_oscillation" (箱体震荡)
    # "slow_bull" (慢牛)
    # =========================================
    
    rally_shape = "unknown"

    return {
        "features": {
            "rally_shape": rally_shape,
            "has_rally_shape": True if rally_shape != "unknown" else False
        }
    }
