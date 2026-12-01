# -*- coding: utf-8 -*-
"""find_d0_qlib.py —— 寻找 D0 锚点（Qlib 口径，排除近期 30 日数据）"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str
from algorithm.analysis.bin_range import _bin_range as standard_stats


def _anchor_d0_qlib(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    # ==================== 1. 截断近期数据 ====================
    exclude_days = int(params.get("recent_days", 180))
    if len(df) <= exclude_days:
        return {}  # 数据太短，不足 30 天，直接放弃

    orig_len = len(df)
    df_cut = df.iloc[:-exclude_days].reset_index(drop=True)
    end_pos = len(df_cut) - 1

    # ==================== 2. 单窗口找极值 ====================
    window_days = int(params.get("prior_days", 60))
    bin_size_days = int(params.get("bin_size_days", 20))

    seg = df_cut.iloc[max(0, end_pos - (window_days - 1)): end_pos + 1]
    if seg.empty:
        return {}
    final_idx = seg['low'].idxmin()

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
        "recent_days": {"type": "number", "default": 180, "desc": "排除近期天数（本算法）"},
        "prior_days": {"type": "number", "default": 60, "desc": "单窗口长度"},
        "bin_size_days": {"type": "number", "default": 20, "desc": "统计分箱天数"}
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