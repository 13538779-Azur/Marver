# -*- coding: utf-8 -*-
"""find_ma60_reversal.py —— 编排：以参考点判方向，上涨继续往左找 l，判到下降才出 h"""


import pandas as pd

from infra.contracts.tools.time_utils import format_date_to_str


STEP = 5            # 采样步长（根）
DESPIKE_PCT = 1.0   # 毛刺门槛：5 根差分绝对值（%）
FLAT_PCT = 0.2      # 平盘门槛：每根平均变动绝对值（%）
CONFIRM = 4         # 拐点前后确认根数


def _anchor_ma60_reversal(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")

    empty = {"ma60_pivots": None, "ma60_segments": None,
             "ma60_d0_stage": None, "ma60_prev_stage": None}

    def ma60_col_of(x):
        return 'ma60' if 'ma60' in x.columns else 'MA60'

    def ma60_value(x, i, col):
        if i is None or i < 0 or i >= len(x):
            return None
        try:
            v = float(x.loc[i, col])
        except Exception:
            return None
        return None if pd.isna(v) else v

    def to_point(x, idx, col):
        if idx is None:
            return None
        return {
            "idx": int(idx),
            "date": format_date_to_str(x.loc[idx, 'date']),
            "ma60": round(float(x.loc[idx, col]), 4),
        }

    def series(x, col):
        return [float(x.loc[k, col]) for k in range(len(x))]

    def diffs(m):
        return [(a, (m[a + STEP] - m[a]) / m[a] * 100)
                for a in range(0, len(m) - STEP, STEP)]

    def segments(ds):
        segs = []
        for pos, d in ds:
            if segs and (segs[-1]["cum"] > 0) == (d > 0):
                segs[-1]["cum"] += d
                segs[-1]["end"] = pos + STEP
                segs[-1]["count"] += 1
            else:
                segs.append({"start": pos, "end": pos + STEP, "cum": d, "count": 1})
        return segs

    def despike(segs):
        changed = True
        while changed:
            changed = False
            for k in range(1, len(segs) - 1):
                cur, prev, nxt = segs[k], segs[k - 1], segs[k + 1]
                if cur["count"] != 1:
                    continue
                if (prev["cum"] > 0) != (nxt["cum"] > 0):
                    continue
                if abs(cur["cum"]) >= DESPIKE_PCT:
                    continue
                prev["cum"] += cur["cum"] + nxt["cum"]
                prev["end"] = nxt["end"]
                prev["count"] += cur["count"] + nxt["count"]
                del segs[k:k + 2]
                changed = True
                break
        return segs

    def confirm(m, pos, want_top):
        lo = max(0, pos - CONFIRM)
        hi = min(len(m) - 1, pos + CONFIRM)
        best = lo
        for k in range(lo, hi + 1):
            if (m[k] > m[best]) if want_top else (m[k] < m[best]):
                best = k
        return best

    def pivots(m, segs):
        out = []
        for k in range(len(segs) - 1):
            pos = segs[k]["end"]
            want_top = not (segs[k + 1]["cum"] > 0)
            idx = confirm(m, pos, want_top)
            if out and out[-1]["idx"] == idx:
                continue
            out.append({"kind": "h" if want_top else "l", "idx": idx})
        return out

    def label(m, a, b):
        span = b - a
        if span <= 0:
            return None
        avg = (m[b] / m[a] - 1) * 100 / span
        if avg >= FLAT_PCT:
            lab = "up"
        elif avg <= -FLAT_PCT:
            lab = "down"
        elif avg > 0:
            lab = "flatup"
        else:
            lab = "flatdown"
        return {"per_bar": round(avg, 4), "label": lab}

    if df is None or df.empty or d0_idx is None:
        return empty

    df = df.copy().reset_index(drop=True)
    col = ma60_col_of(df)
    m = series(df, col)
    if len(m) <= STEP:
        return empty

    segs = despike(segments(diffs(m)))
    piv = pivots(m, segs)
    pivots_out = [{"kind": p["kind"], "point": to_point(df, p["idx"], col)} for p in piv]

    seg_out = []
    for k in range(len(piv) - 1):
        info = label(m, piv[k]["idx"], piv[k + 1]["idx"])
        if info is None:
            continue
        seg_out.append({
            "from_idx": piv[k]["idx"], "to_idx": piv[k + 1]["idx"],
            "per_bar": info["per_bar"], "label": info["label"],
        })

    d0_idx = int(d0_idx)
    d0_stage = prev_stage = None
    for k, s in enumerate(seg_out):
        if s["from_idx"] <= d0_idx <= s["to_idx"]:
            d0_stage = s
            prev_stage = seg_out[k - 1] if k > 0 else None
            break
    if d0_stage is None and seg_out:
        d0_stage = seg_out[-1]
        prev_stage = seg_out[-2] if len(seg_out) > 1 else None

    def stage(s):
        if s is None:
            return None
        return {
            "label": s["label"], "per_bar": s["per_bar"],
            "from_idx": s["from_idx"], "from_date": format_date_to_str(df.loc[s["from_idx"], 'date']),
            "to_idx": s["to_idx"], "to_date": format_date_to_str(df.loc[s["to_idx"], 'date']),
        }

    return {
        "ma60_pivots": pivots_out,
        "ma60_segments": seg_out,
        "ma60_d0_stage": stage(d0_stage),
        "ma60_prev_stage": stage(prev_stage),
    }


_anchor_ma60_reversal.__contract__ = {
    "display_name": "ma60 分段拐点",
    "slot": "anchor.ma60_reversal",
    "status": "draft",
    "guard": "empty",
    "params": {"step": "采样步长（默认 5 根）"},
    "emit": ["ma60_pivots", "ma60_segments", "ma60_d0_stage", "ma60_prev_stage"],
    "depend_on": [],
    "rules": [
        "每 step 根取一个差分；连续同号合并为一段",
        "孤立反号单段且 |累计差分| < 1.0% → 毛刺，并入前段",
        "正负分别累积，每次符号转换即出一个标记点：升段之后是 h、跌段之后是 l",
        "标记点在前、后各 4 根内确认真极值",
        "相邻标记点之间每根平均变动：>=0.2% up、<=-0.2% down、(0,0.2%) flatup、(-0.2%,0) flatdown",
        "h/l 只是高低标记，不代表实质意义；平盘由段标签标识，不作废点",
    ],
}
