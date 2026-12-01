# -*- coding: utf-8 -*-
"""find_d0.py —— 寻找 D0 锚点

两段区间各取最低点，谁更低谁是 D0；再算它到末端的距离。
搬自 calculators/operate/anchors/find_d0.py，逻辑未改。
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str
from algorithm.analysis.bin_range import _bin_range as standard_stats


def _anchor_d0(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    df = df.reset_index(drop=True)
    end_pos = len(df) - 1

    recent_days = int(params.get("recent_days", 180))
    prior_days = int(params.get("prior_days", 60))
    bin_size_days = int(params.get("bin_size_days", 20))

    # 区间1：近 recent_days 天
    seg1 = df.iloc[max(0, end_pos - (recent_days - 1)): end_pos + 1]
    idx1 = seg1['low'].idxmin()
    val1 = float(df.loc[idx1, 'low'])

    # 区间2：再往前 prior_days 天
    seg2 = df.iloc[max(0, end_pos - (recent_days + prior_days - 1)): end_pos - (recent_days - 1)]
    if seg2.empty:
        return {}
    idx2 = seg2['low'].idxmin()
    val2 = float(df.loc[idx2, 'low'])

    final_idx = idx2 if val2 <= val1 else idx1

    d0_dist_end = int(end_pos - final_idx)

    return {
        "d0_idx": final_idx,
        "d0_date": format_date_to_str(df.loc[final_idx, 'date']),
        "d0_close": float(df.loc[final_idx, 'close']),
        "d0_ma60": float(df.loc[final_idx, 'ma60']) if 'ma60' in df.columns and not pd.isna(df.loc[final_idx, 'ma60']) else None,
        "d0_dist_end": d0_dist_end,
        "find_d0_stats": standard_stats(d0_dist_end, bin_size_days),
    }


_anchor_d0.__contract__ = {
    "display_name": "寻找D0锚点",
    "slot": "anchor.d0",
    "status": "draft",
    "guard": "empty",
    "params": {
        "recent_days": {"type": "number", "default": 180, "desc": "近期段窗口"},
        "prior_days": {"type": "number", "default": 60, "desc": "更早段窗口"},
        "bin_size_days": {"type": "number", "default": 20, "desc": "统计分箱天数"},
    },
    "emit": ["d0_idx", "d0_date", "d0_close", "d0_ma60", "d0_dist_end", "find_d0_stats"],
    "depend_on": ["_bin_range"],
    "rules": ["df 空或第二段为空时返回空 dict", "两段最低点取更低者为 D0"],
}
