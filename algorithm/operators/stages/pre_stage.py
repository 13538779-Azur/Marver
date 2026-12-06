# -*- coding: utf-8 -*-
"""pre_stage.py —— d0 前最近一段的 ma60 形态（单段 d1→d0）

以 d0 的 ma60 为基准向左采样（每 strides 根一点）：先定单调方向，沿该方向走到
第一个破坏单调的点，在该点 ±confirm 根内修正出极值 d1；只算 d0→d1 这一段。

role: 给出 d0 之前最近一段的方向、d1 锚点与累计/平均斜率标签
not_do: 不看 d0 之后、不做多段扫描、不改 context、不落盘
surface: _run(context, params)
debt: 斜率计算暂为本地实现，待接入共用算子
"""
import pandas as pd

from algorithm.calculators.indicators.derived_indicators import _avg_daily_return, _cum_return
from infra.support.tools.time_utils import format_date_to_str

KEYS = ("pre_stage_d1_idx", "pre_stage_d1_date", "pre_stage_cum", "pre_stage_avg", "pre_stage_label")


def _empty() -> dict:
    return {k: None for k in KEYS}


def _col(df):
    if "ma60" in df.columns:
        return "ma60"
    if "MA60" in df.columns:
        return "MA60"
    return None


def _series(df, col) -> list:
    return [float(df.loc[k, col]) for k in range(len(df))]


def _walk(m, d0, strides, confirm):
    """向左走单调，返回 (d1_idx, up)；走不动或数据不足返回 None。

    up=True 指时间正序上升（向左越来越低），d1 取最低点；否则取最高点。
    """
    j = d0 - strides
    if j < 0:
        return None
    up = m[j] < m[d0]

    while True:
        nxt = j - strides
        if nxt < 0:
            break
        still = (m[nxt] < m[j]) if up else (m[nxt] > m[j])
        if not still:
            break
        j = nxt

    lo = max(0, j - confirm)
    hi = min(d0, j + confirm)
    if hi < lo:
        return None
    if up:
        best = min(range(lo, hi + 1), key=lambda k: m[k])
    else:
        best = max(range(lo, hi + 1), key=lambda k: m[k])
    return best, up


def _slope(df, col, d1, d0, flat_pct):
    """d1→d0 的累计与每根平均（%），两者都调公共算子（指定列）。"""
    cum = _cum_return(df, d1, d0, col)
    if cum is None:
        return None
    avg = _avg_daily_return(df, d1, d0, col)
    if avg >= flat_pct:
        lab = "up"
    elif avg <= -flat_pct:
        lab = "down"
    elif avg > 0:
        lab = "flatup"
    else:
        lab = "flatdown"
    return round(cum, 4), round(avg, 4), lab


def _point(df, idx, col) -> dict:
    v = float(df.loc[idx, col])
    return {
        "idx": int(idx),
        "date": format_date_to_str(df.loc[idx, "date"]),
        "ma60": None if pd.isna(v) else round(v, 4),
    }


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    if df is None or df.empty or d0_idx is None:
        return _empty()

    df = df.copy().reset_index(drop=True)
    d0_idx = int(d0_idx)
    if d0_idx <= 0 or d0_idx >= len(df):
        return _empty()

    col = _col(df)
    if col is None:
        return _empty()

    for k in ("strides", "confirm", "flat_pct"):
        if k not in params:
            raise ValueError(f"❌ 缺少参数：{k}")
    strides = int(params["strides"])
    confirm = int(params["confirm"])
    flat_pct = float(params["flat_pct"])
    if strides <= 0:
        return _empty()

    m = _series(df, col)
    walked = _walk(m, d0_idx, strides, confirm)
    if walked is None:
        return _empty()
    d1_idx, _up = walked

    slope = _slope(df, col, d1_idx, d0_idx, flat_pct)
    if slope is None:
        return _empty()
    cum, avg, lab = slope

    pt = _point(df, d1_idx, col)
    return {
        "pre_stage_d1_idx": pt["idx"],
        "pre_stage_d1_date": pt["date"],
        "pre_stage_cum": cum,
        "pre_stage_avg": avg,
        "pre_stage_label": lab,
        "aux": {"pre_stage_d1_ma60": pt["ma60"]},
    }


CONTRACT = {
    "display_name": "d0 前 ma60 形态",
    "slot": "pre_stage",
    "run_mode": "prev_test",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {
        "strides": {"type": "number", "default": 5, "desc": "采样步长（根）"},
        "confirm": {"type": "number", "default": 4, "desc": "停止点前后修正根数"},
        "flat_pct": {"type": "number", "default": 0.2, "desc": "平盘门槛：每根平均变动（%）"},
    },
    "emit": [
        {"key": "pre_stage_d1_idx", "label": "D1 位置"},
        {"key": "pre_stage_d1_date", "label": "D1 日期"},
        {"key": "pre_stage_cum", "label": "D0 累计变化"},
        {"key": "pre_stage_avg", "label": "D0 每根平均"},
        {"key": "pre_stage_label", "label": "D0 前段形态"},
    ],
    "emit_aux": [
        {"key": "pre_stage_d1_ma60", "label": "D1 MA60"},
    ],
}
