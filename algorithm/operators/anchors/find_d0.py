# -*- coding: utf-8 -*-
"""find_d0.py —— 寻找 D0 锚点

时间轴（末根为最新）：

    [ prior_days 根 ]        [ recent_days 根 ]
    在窗口内取最低           截断，不参与任何计算

1 d0 = prior_days 根内最低价的低点，主输出为日期（d0_date），d0_idx 仅作位置
2 d0_end_count = d0 到窗尾的序号，窗尾那根 = 1、往前递增
3 d0_stats 为辅助产物：按 bin_size_days 分箱统计 d0_end_count 落档
  依赖 params_aux.bin_size_days，主流程不使用

只做回溯口径：窗口自末根向前截，窗口滑动后整段重算。
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str
from algorithm.analysis.bin_range import _bin_range as standard_stats


def _run(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}

    df = df.reset_index(drop=True)

    prior_days = int(params["prior_days"])
    recent_days = int(params["recent_days"])
    aux = params          # aux 参数与主参数同层扁平存放
    bin_size_days = aux.get("bin_size_days")

    end_pos = len(df) - 1
    usable_end = end_pos - recent_days          # 尾部 recent_days 根整段截断
    if usable_end < 0:
        return {}

    prior_start = max(0, usable_end - (prior_days - 1))
    seg = df.iloc[prior_start:usable_end + 1]
    if seg.empty:
        return {}

    pos = int(seg["low"].idxmin())            # reset_index 后标签即位置
    row = df.loc[pos]

    ma60 = None
    if "ma60" in df.columns and not pd.isna(row["ma60"]):
        ma60 = float(row["ma60"])

    out = {
        "d0_idx": int(pos),
        "d0_date": format_date_to_str(row["date"]),
        "d0_close": float(row["close"]),
        "d0_ma60": ma60,
        "d0_end_count": int(usable_end - pos + 1),
    }

    # 辅助产物：只有给了 bin_size_days 才出，主流程不依赖它
    if bin_size_days is not None:
        out["d0_stats"] = standard_stats(out["d0_end_count"], int(bin_size_days))

    return out


CONTRACT = {
    # ── 主干 7 键 ──
    "display_name": "寻找 D0 锚点",
    "slot": "find_d0",
    "run_mode": "prev_test",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": [],
    "params": {
        "prior_days": {"type": "number", "desc": "远期窗口天数"},
        "recent_days": {"type": "number", "desc": "近期窗口天数"},
    },
    "emit": [
        {"key": "d0_idx", "label": "D0 位置"},
        {"key": "d0_date", "label": "D0 日期"},
        {"key": "d0_close", "label": "D0 收盘价"},
        {"key": "d0_ma60", "label": "D0 MA60"},
        {"key": "d0_end_count", "label": "D0 距窗尾天数"},
    ],

    # ── 可选块 3 键 ──
    "calls": ["bin_range"],
    "params_aux": {
        "bin_size_days": {"type": "number", "desc": "统计分箱天数"},
    },
    "emit_aux": [{"key": "d0_stats", "label": "D0 分箱统计"}],
}
