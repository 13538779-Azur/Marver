# -*- coding: utf-8 -*-
"""find_d0.py —— 寻找 D0 锚点

时间轴（末根为最新）：

    前窗口 prior_window 根 | 后窗口 recent_window 根 | 末根
                          ↑ 切分点

  1 d0      = 前窗口内最低价的低点，主输出为日期（d0_date），d0_idx 仅作位置辅助
  2 d0_new  = 后窗口内最低价的低点，仅当严格低于 d0 时才输出
  3 close / ma60 / 到末端的距离随之各自给出

只做回溯口径：窗口自末根向前截，窗口滑动后整段重算。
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

    def low_at(pos):
        """取某个位置的低点及其附带字段（内置，避免多一个顶层函数）"""
        row = df.loc[pos]
        ma60 = None
        if "ma60" in df.columns and not pd.isna(row["ma60"]):
            ma60 = float(row["ma60"])
        return {
            "idx": int(pos),
            "date": format_date_to_str(row["date"]),
            "close": float(row["close"]),
            "ma60": ma60,
            "low": float(row["low"]),
        }

    prior_window = int(params.get("prior_window", 60))
    recent_window = int(params.get("recent_window", 120))
    bin_size_days = int(params.get("bin_size_days", 20))

    recent_start = max(0, end_pos - (recent_window - 1))
    prior_end = recent_start - 1
    prior_start = max(0, prior_end - (prior_window - 1))

    if prior_end < 0:  # 数据还不够一个后窗口，前窗口不存在
        return {}

    seg_prior = df.iloc[prior_start:prior_end + 1]
    seg_recent = df.iloc[recent_start:end_pos + 1]

    d0 = low_at(int(seg_prior["low"].idxmin()))
    d0_dist_end = int(end_pos - d0["idx"])

    out = {
        "d0_idx": d0["idx"],
        "d0_date": d0["date"],
        "d0_close": d0["close"],
        "d0_ma60": d0["ma60"],
        "d0_dist_end": d0_dist_end,
        "find_d0_stats": standard_stats(d0_dist_end, bin_size_days),
    }

    # 后窗口严格更低才算新低；等值不算，避免同一根被两个键各说一遍
    new = low_at(int(seg_recent["low"].idxmin()))
    if new["low"] < d0["low"]:
        out.update({
            "d0_new_idx": new["idx"],
            "d0_new_date": new["date"],
            "d0_new_close": new["close"],
            "d0_new_ma60": new["ma60"],
            "d0_new_dist_end": int(end_pos - new["idx"]),
        })

    return out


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
