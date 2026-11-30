# -*- coding: utf-8 -*-
"""find_d0_qlib.py —— 寻找 D0 锚点（Qlib 口径，排除近期 30 日数据）"""
import pandas as pd

from infra.contracts.tools.time_utils import format_date_to_str
from algorithm.analysis.bin_range import _bin_range as standard_stats


def _anchor_d0_qlib(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    # ==================== 1. 截断近期数据 ====================
    exclude_days = params.get("exclude_days", 30)
    if len(df) <= exclude_days:
        return {}  # 数据太短，不足 30 天，直接放弃

    orig_len = len(df)
    df_cut = df.iloc[:-exclude_days].reset_index(drop=True)
    end_pos = len(df_cut) - 1

    # ==================== 2. 沿用标准双窗口找极值 ====================
    segment1_days = params["segment_days"]["segment1_days"]
    segment2_days = params["segment_days"]["segment2_days"]
    bin_size_days = params["bin_size_days"]["bin_size_days"]

    # 区间1：近期段
    seg1 = df_cut.iloc[max(0, end_pos - (segment1_days - 1)): end_pos + 1]
    idx1 = seg1['low'].idxmin()
    val1 = float(df_cut.loc[idx1, 'low'])

    # 区间2：更早的段
    seg2 = df_cut.iloc[max(0, end_pos - (segment1_days + segment2_days - 1)): end_pos - (segment1_days - 1)]
    if seg2.empty:
        return {}
    idx2 = seg2['low'].idxmin()
    val2 = float(df_cut.loc[idx2, 'low'])

    final_idx = idx2 if val2 <= val1 else idx1

    # ==================== 3. 计算距离并输出 ====================
    # 注意：这里的 dist_end 是相对于“原始数据末尾”的距离，方便和实盘版本在同一个时间维度对比
    d0_dist_end = int(orig_len - 1 - final_idx)

    return {
        "d0_qlib_idx": final_idx,
        "d0_qlib_date": format_date_to_str(df_cut.loc[final_idx, 'date']),
        "d0_qlib_close": float(df_cut.loc[final_idx, 'close']),
        "d0_qlib_ma60": float(df_cut.loc[final_idx, 'ma60']) if 'ma60' in df_cut.columns and not pd.isna(df_cut.loc[final_idx, 'ma60']) else None,
        "d0_qlib_dist_end": d0_dist_end,
        "find_d0_qlib_stats": standard_stats(d0_dist_end, bin_size_days),
    }


_anchor_d0_qlib.__contract__ = {
    "display_name": "寻找D0锚点(Qlib)",
    "slot": "anchor.d0_qlib",
    "status": "draft",
    "guard": "empty",
    "params": {
        "segment_days": "segment1_days / segment2_days 两段长度",
        "bin_size_days": "统计分箱天数",
        "exclude_days": "排除近期的天数（默认30天）"
    },
    "emit": [
        "d0_qlib_idx", 
        "d0_qlib_date", 
        "d0_qlib_close", 
        "d0_qlib_ma60", 
        "d0_qlib_dist_end", 
        "find_d0_qlib_stats"
    ],
    "depend_on": ["_bin_range"],
    "rules": [
        "df 剔除最后 exclude_days 根K线",
        "剩余数据执行与实盘版本完全相同的双窗口极值寻找",
        "输出字段全部带 qlib 后缀以作区分"
    ],
}