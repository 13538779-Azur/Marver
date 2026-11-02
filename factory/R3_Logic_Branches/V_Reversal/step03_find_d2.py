# -*- coding: utf-8 -*-
"""step03_find_d2.py —— 前测模式专属：寻找 D2 (V_reversal主线)"""
import pandas as pd
from Factory.common.registry import register_operator, register_outputs
from Infra.coordinate.business_mode import CURRENT_MODE, BusinessMode

@register_operator("step03_find_d2")
@register_outputs(["d2_idx", "d2_date", "d2_role", "d2_offset", "has_d2"])
def step03_find_d2(context: dict, params: dict) -> dict:
    # 1. 模式守卫
    if CURRENT_MODE != BusinessMode.PREV_TEST:
        raise ValueError(f"❌ step03_find_d2 仅限前测模式，当前: {CURRENT_MODE}")

    # 2. 数据守卫：没数据直接抛错
    df = context.get("df")
    d1_idx = context.get("features", {}).get("d1_idx")
    d0_idx = context.get("features", {}).get("d0_idx")

    if df is None or df.empty or d1_idx is None or d0_idx is None:
        raise ValueError("❌ 没数据：df为空或d1/d0未找到")

    main_class = context.get("features", {}).get("main_class")

    # 3. 大类分叉守卫：本算子专供 V_reversal
    if main_class != "V_reversal":
        raise ValueError(f"❌ 算子不匹配：本函数仅供 V_reversal 寻找 D2，当前大类为 {main_class}")

    # 4. 取区间并计算唯一事实指标：换手率TR最低点 (强转float防呆)
    df = df.copy()
    df['换手率TR'] = pd.to_numeric(df['换手率TR'], errors='coerce').astype(float)
    df_seg = df.loc[d1_idx : d0_idx]
    if df_seg.empty or df_seg['换手率TR'].isna().all():
        return {"features": {"has_d2": False, "d2_role": "unknown"}}

    d2_idx = df_seg['换手率TR'].idxmin()

    # 5. 辅助特征计算 (原 A/B 规则，现在纯作为特征输出)
    drop_days = d0_idx - d1_idx
    
    seg_A = int(params.get("d2_rule_A_seg_H", 30))
    step_A = int(params.get("d2_rule_A_step_H", 5))
    n_min_A = int(params.get("d2_rule_A_n_min_H", 10))
    n_max_A = int(params.get("d2_rule_A_n_max_H", 30))
    
    seg_B = int(params.get("d2_rule_B_seg_H", 15))
    step_B = int(params.get("d2_rule_B_step_H", 3))
    n_min_B = int(params.get("d2_rule_B_n_min_H", 9))
    n_max_B = int(params.get("d2_rule_B_n_max_H", 33))

    def get_n_back(seg, step, n_min, n_max):
        if seg <= 0: return n_min
        blocks = drop_days // seg
        n = n_min + step * blocks
        return min(max(n, n_min), n_max)

    n_back_A = get_n_back(seg_A, step_A, n_min_A, n_max_A)
    n_back_B = get_n_back(seg_B, step_B, n_min_B, n_max_B)

    # 算 offset 作为特征 (A规则和B规则极值天数的偏移)
    ta_A = df['换手率TR'].rolling(n_back_A).mean().loc[d1_idx : d0_idx].dropna()
    ta_B = df['换手率TR'].rolling(n_back_B).mean().loc[d1_idx : d0_idx].dropna()
    
    idx_A = ta_A.idxmin() if not ta_A.empty else None
    idx_B = ta_B.idxmin() if not ta_B.empty else None
    d2_offset = abs(idx_A - idx_B) if (idx_A is not None and idx_B is not None) else None

    return {
        "features": {
            "d2_idx": d2_idx,
            "d2_date": str(df.loc[d2_idx, '日期'].date()),
            "d2_role": "absolute_volume_floor", # 标识：绝对地量底
            "d2_offset": d2_offset,
            "has_d2": True
        }
    }
