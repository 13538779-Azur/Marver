# -*- coding: utf-8 -*-
import pandas as pd
from infra.contracts.registry import register_act
from infra.support.time_utils import format_date_to_str
from factory.process.find_anchors._utils import _safe_int

@register_act(
    name="find_d0",
    display_name="寻找D0锚点",
    category={"type": "function", "kind": "act", "group": "anchors"},
    inputs=["df"],
    outputs=["d0_idx", "d0_date", "d0_close", "d0_ma60", "has_d0"]
)
def find_d0(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {"has_d0": False}

    df = df.copy()
    end_pos = len(df) - 1

    # 从 params 读取天数，兜底 60 和 120
    seg1_days = _safe_int(params.get("seg1_days"), 60)
    seg2_days = _safe_int(params.get("seg2_days"), 120)

    # 区间1：近 seg1_days 天
    seg1 = df.iloc[max(0, end_pos - (seg1_days - 1)): end_pos + 1]
    idx1 = seg1['low'].idxmin()
    val1 = float(df.loc[idx1, 'low'])

    # 区间2：再往前 seg2_days 天
    seg2 = df.iloc[max(0, end_pos - (seg1_days + seg2_days - 1)): end_pos - (seg1_days - 1)]
    if seg2.empty:
        return {"has_d0": False}
    idx2 = seg2['low'].idxmin()
    val2 = float(df.loc[idx2, 'low'])

    # 取更低者
    final_idx = idx2 if val2 <= val1 else idx1

    return {
        "d0_idx": final_idx,
        "d0_date": format_date_to_str(df.loc[final_idx, 'date']),
        "d0_close": float(df.loc[final_idx, 'close']),
        "d0_ma60": float(df.loc[final_idx, 'ma60']) if 'ma60' in df.columns and not pd.isna(df.loc[final_idx, 'ma60']) else None,
        "has_d0": True
    }
