# -*- coding: utf-8 -*-
"""find_d2.py —— 寻找 D2 (V_reversal主线)"""
import pandas as pd
from infra.contracts.registry import register_act

@register_act(
    name="find_d2",
    display_name="寻找D2锚点",
    category={"type": "function", "kind": "act", "group": "reversal"},
    inputs=["df", "d1_idx", "d0_idx"],
    outputs=["d2_idx", "d2_date", "d2_role", "d2_offset", "has_d2"]
)
def find_d2(context: dict, params: dict) -> dict:
    # 1. 数据守卫：没数据直接抛错
    df = context.get("df")
    d1_idx = context.get("features", {}).get("d1_idx")
    d0_idx = context.get("features", {}).get("d0_idx")

    if df is None or df.empty or d1_idx is None or d0_idx is None:
        raise ValueError("❌ 没数据：df为空或d1/d0未找到")

    # 2. 取区间并计算唯一事实指标：换手率TR最低点
    df = df.copy()
    df['turnover_ratio'] = pd.to_numeric(df['turnover_ratio'], errors='coerce').astype(float)
    df_seg = df.loc[d1_idx : d0_idx]
    if df_seg.empty or df_seg['turnover_ratio'].isna().all():
        return {"features": {"has_d2": False, "d2_role": "unknown"}}

    d2_idx = df_seg['turnover_ratio'].idxmin()

    # 3. 辅助特征计算 (原 A/B 规则，纯作为特征输出)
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

    ta_A = df['turnover_ratio'].rolling(n_back_A).mean().loc[d1_idx : d0_idx].dropna()
    ta_B = df['turnover_ratio'].rolling(n_back_B).mean().loc[d1_idx : d0_idx].dropna()
    
    idx_A = ta_A.idxmin() if not ta_A.empty else None
    idx_B = ta_B.idxmin() if not ta_B.empty else None
    d2_offset = abs(idx_A - idx_B) if (idx_A is not None and idx_B is not None) else None

    return {
        "features": {
            "d2_idx": d2_idx,
            "d2_date": str(df.loc[d2_idx, 'date'].date()),
            "d2_role": "absolute_volume_floor",
            "d2_offset": d2_offset,
            "has_d2": True
        }
    }
