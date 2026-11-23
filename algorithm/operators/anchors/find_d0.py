# -*- coding: utf-8 -*-
"""find_d0.py —— 寻找 D0 锚点

两段区间各取最低点，谁更低谁是 D0；再算它到末端的距离。
搬自 calculators/operate/anchors/find_d0.py，逻辑未改。
"""
import pandas as pd

from infra.contracts.tools.time_utils import format_date_to_str
from calculators.calc.stats.standard_stats import _standard_stats as standard_stats


def _anchor_d0(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    df = df.reset_index(drop=True)
    end_pos = len(df) - 1

    segment1_days = params["segment_days"]["segment1_days"]
    segment2_days = params["segment_days"]["segment2_days"]
    bin_size_days = params["bin_size_days"]["bin_size_days"]

    # 区间1：近 segment1_days 天
    seg1 = df.iloc[max(0, end_pos - (segment1_days - 1)): end_pos + 1]
    idx1 = seg1['low'].idxmin()
    val1 = float(df.loc[idx1, 'low'])

    # 区间2：再往前 segment2_days 天
    seg2 = df.iloc[max(0, end_pos - (segment1_days + segment2_days - 1)): end_pos - (segment1_days - 1)]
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
        "segment_days": "segment1_days / segment2_days 两段长度",
        "bin_size_days": "统计分箱天数",
    },
    "emit": ["d0_idx", "d0_date", "d0_close", "d0_ma60", "d0_dist_end", "find_d0_stats"],
    "depend_on": ["_standard_stats"],
    "rules": ["df 空或第二段为空时返回空 dict", "两段最低点取更低者为 D0"],
}
