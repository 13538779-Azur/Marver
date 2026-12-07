# -*- coding: utf-8 -*-
"""shape_refine.py —— 段表精修：逐根 ± → 同向合并 → peak / valley 标注

以 shape_verify 的最早拐点为起点、最晚拐点为终点（起点不标）：
    起点之后逐根比较 ma60：后一根 > 前一根 → +，否则 -
    连续同号合并成段
    + 段的终点标 peak，- 段的终点标 valley，末段照标
    不合并、不修毛刺、不改段边界

role: 给段表挂 peak / valley 标签
not_do: 不修毛刺、不合并段、不落盘
surface: _run(context, params)
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str


def _col(df):
    if "ma60" in df.columns:
        return "ma60"
    if "MA60" in df.columns:
        return "MA60"
    return None


def _run(context, params):
    df = context.get("df")
    highs = context.get("ma60_pivot_high") or []
    lows = context.get("ma60_pivot_low") or []

    if df is None or df.empty:
        raise ValueError("❌ shape_refine 入参 df 为空")
    if not highs and not lows:
        raise ValueError("❌ shape_refine 缺少 shape_verify 的拐点")

    df = df.copy().reset_index(drop=True)
    col = _col(df)
    if col is None:
        raise ValueError("❌ shape_refine 数据中没有 ma60 列")

    m = pd.to_numeric(df[col], errors="coerce").tolist()
    idxs = [p["idx"] for p in list(highs) + list(lows)]
    start, end = int(min(idxs)), int(max(idxs))
    if start >= end:
        raise ValueError(f"❌ shape_refine 区间无效：{start} / {end}")

    segs = []
    for k in range(start + 1, end + 1):
        if pd.isna(m[k - 1]) or pd.isna(m[k]):
            continue
        s = "+" if m[k] > m[k - 1] else "-"
        if segs and segs[-1]["sign"] == s:
            segs[-1]["end_idx"] = k
        else:
            segs.append({"sign": s, "start_idx": k - 1, "end_idx": k})

    out = []
    for i, s in enumerate(segs):
        a, b = s["start_idx"], s["end_idx"]
        bars = b - a
        net = (m[b] / m[a] - 1) * 100
        out.append({
            "seq": i + 1,
            "sign": s["sign"],
            "start_idx": a,
            "start_date": format_date_to_str(df.loc[a, "date"]),
            "end_idx": b,
            "end_date": format_date_to_str(df.loc[b, "date"]),
            "bars": bars,
            "net_pct": None if pd.isna(net) else net,
            "per_bar": None if pd.isna(net) else net / bars,
            "mark": "peak" if s["sign"] == "+" else "valley",
        })

    peaks = [
        {"idx": r["end_idx"], "date": r["end_date"], "ma60": m[r["end_idx"]]}
        for r in out if r["sign"] == "+"
    ]
    valleys = [
        {"idx": r["end_idx"], "date": r["end_date"], "ma60": m[r["end_idx"]]}
        for r in out if r["sign"] == "-"
    ]
    return {
        "ma60_refine_stages": out,
        "ma60_peak": peaks,
        "ma60_valley": valleys,
    }


CONTRACT = {
    "display_name": "ma60 段表精修",
    "slot": "shape_refine",
    "run_mode": "fore_cast",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["ma60_pivot_high", "ma60_pivot_low"],
    "params": {},
    "emit": [
        {"key": "ma60_refine_stages", "label": "精修段表"},
        {"key": "ma60_peak", "label": "ma60 峰点"},
        {"key": "ma60_valley", "label": "ma60 谷点"},
    ],
}
