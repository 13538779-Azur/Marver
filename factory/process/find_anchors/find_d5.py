# -*- coding: utf-8 -*-
import pandas as pd
from infra.contracts.registry import register_act
from infra.support.time_utils import format_date_to_str
from factory.process.find_anchors._utils import _safe_int

@register_act(
    name="find_d5",
    display_name="寻找D5高点",
    category={"type": "function", "kind": "act", "group": "anchors"},
    inputs=["df", "d0_idx"],
    outputs=["d5_idx", "d5_date", "d5_close", "d0_d5_gain", "has_d5"]
)
def find_d5(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    
    if df is None or df.empty:
        raise ValueError("❌ 没数据：df为空")
    if d0_idx is None:
        raise ValueError("❌ 流程错：d0_idx未就绪")

    # 从 params 读取最大前瞻天数，默认 120
    max_forward_days = _safe_int(params.get("max_forward_days"), 120)

    df = df.copy()
    df['close'] = pd.to_numeric(df['close'], errors='coerce')
    
    # 限制搜索范围，防止看穿太远的未来
    df_scope = df.iloc[d0_idx + 1 : d0_idx + 1 + max_forward_days]
    
    if df_scope.empty:
        return {"has_d5": False}

    d5_idx = df_scope['close'].idxmax()
    d0_d5_gain = pure_calc_cum_return(df, d0_idx, d5_idx)

    return {
        "d5_idx": d5_idx,
        "d5_date": format_date_to_str(df.loc[d5_idx, 'date']),
        "d5_close": float(df.loc[d5_idx, 'close']),
        "d0_d5_gain": d0_d5_gain,
        "has_d5": True
    }
