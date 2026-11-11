# -*- coding: utf-8 -*-
"""find_d3.py —— 寻找 D3 (V_reversal主线)"""
import pandas as pd
from infra.contracts.registry import register_act
from factory.calculators.abu_tags import check_signal

@register_act(
    name="find_d3",
    display_name="寻找D3锚点",
    category={"type": "function", "kind": "act", "group": "reversal"},
    inputs=["df", "d0_idx", "d5_idx"],
    outputs=["d3_idx", "d3_date", "d3_role", "d3_abu_signal", "has_d3"]
)
def find_d3(context: dict, params: dict) -> dict:
    df = context.get("df")
    d0_idx = context.get("features", {}).get("d0_idx")
    d5_idx = context.get("features", {}).get("d5_idx")

    if df is None or df.empty or d0_idx is None or d5_idx is None:
        raise ValueError("❌ 没数据：df为空或d0_idx/d5_idx未就绪")

    main_class = context.get("features", {}).get("main_class")
    if main_class != "V_reversal":
        raise ValueError(f"❌ 算子不匹配：本函数仅供 V_reversal 寻找 D3，当前大类为 {main_class}")

    df = df.copy()
    df['high'] = pd.to_numeric(df['high'], errors='coerce').astype(float)

    df_seg = df.loc[d0_idx + 1 : d5_idx]
    if df_seg.empty:
        return {"features": {"has_d3": False, "d3_role": "unknown"}}

    d3_idx = df_seg['high'].idxmax()

    abu_signal = check_signal(df, d3_idx, params)
    signal_tag = 1 if abu_signal == "A" else (0.5 if abu_signal == "B" else 0)

    return {
        "features": {
            "d3_idx": d3_idx,
            "d3_date": str(df.loc[d3_idx, 'date'].date()),
            "d3_role": "d5_prior_peak",
            "d3_abu_signal": signal_tag,
            "has_d3": True
        }
    }
