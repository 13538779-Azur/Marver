# -*- coding: utf-8 -*-
"""pre_stage.py —— d0 之前的 ma60 形态

以 d0 日的 ma60 为锚点，只用 d0 及之前的 K 线：采样差分 → 同号合并成段 → 去毛刺
→ 确认拐点 → 每段贴标签（up/down/flatup/flatdown），末段收口在 d0。

role: 给出 d0 之前的 ma60 段列表、拐点，以及紧邻 d0 那一段的形态标签
not_do: 不看 d0 之后、不改 context、不落盘、不做基本面判断
surface: _run(context, params)
debt: 无
"""
import pandas as pd

from infra.support.tools.time_utils import format_date_to_str


def _empty() -> dict:
    return {"pre_stage_segments": None, "pre_stage_pivots": None, "pre_stage_label": None}


def _col(df):
    """ma60 列名两套写法取其一；都没有返回 None，由调用方走空分支。"""
    if "ma60" in df.columns:
        return "ma60"
    if "MA60" in df.columns:
        return "MA60"
    return None


def _series(df, col) -> list:
    return [float(df.loc[k, col]) for k in range(len(df))]


def _diffs(m, strides) -> list:
    """每 strides 根取一个差分，单位百分比；基数为 0 的跳过。"""
    out = []
    for a in range(0, len(m) - strides, strides):
        base = m[a]
        if base == 0:
            continue
        out.append((a, (m[a + strides] - base) / base * 100))
    return out


def _segments(ds, strides, end_cap) -> list:
    """连续同号差分的段合并；段尾夹在 end_cap（= d0）以内。"""
    segs = []
    for pos, d in ds:
        end = min(pos + strides, end_cap)
        if segs and (segs[-1]["cum"] > 0) == (d > 0):
            segs[-1]["cum"] += d
            segs[-1]["end"] = end
            segs[-1]["count"] += 1
        else:
            segs.append({"start": pos, "end": end, "cum": d, "count": 1})
    return segs


def _despike(segs, despike_pct) -> list:
    """孤立反号单段且 |cum| < despike_pct → 并入前段；反复跑到稳定。"""
    changed = True
    while changed:
        changed = False
        for k in range(1, len(segs) - 1):
            cur, prev, nxt = segs[k], segs[k - 1], segs[k + 1]
            if cur["count"] != 1:
                continue
            if (prev["cum"] > 0) != (nxt["cum"] > 0):
                continue
            if abs(cur["cum"]) >= despike_pct:
                continue
            prev["cum"] += cur["cum"] + nxt["cum"]
            prev["end"] = nxt["end"]
            prev["count"] += cur["count"] + nxt["count"]
            del segs[k:k + 2]
            changed = True
            break
    return segs


def _confirm(m, pos, want_top, confirm) -> int:
    """在 pos ± confirm 内取真极值位置。"""
    lo = max(0, pos - confirm)
    hi = min(len(m) - 1, pos + confirm)
    best = lo
    for k in range(lo, hi + 1):
        if (m[k] > m[best]) if want_top else (m[k] < m[best]):
            best = k
    return best


def _pivots(m, segs, confirm) -> list:
    """每两次段符号切换出一个标记点：升段之后是 h、跌段之后是 l。"""
    out = []
    for k in range(len(segs) - 1):
        pos = segs[k]["end"]
        want_top = not (segs[k + 1]["cum"] > 0)
        idx = _confirm(m, pos, want_top, confirm)
        if out and out[-1]["idx"] == idx:
            continue
        out.append({"kind": "h" if want_top else "l", "idx": idx})
    return out


def _label(m, a, b, flat_pct):
    """两点之间每根平均变动 → up / down / flatup / flatdown。"""
    span = b - a
    if span <= 0 or m[a] == 0:
        return None
    avg = (m[b] / m[a] - 1) * 100 / span
    if avg >= flat_pct:
        lab = "up"
    elif avg <= -flat_pct:
        lab = "down"
    elif avg > 0:
        lab = "flatup"
    else:
        lab = "flatdown"
    return {"per_bar": round(avg, 4), "label": lab}


def _point(df, idx, col) -> dict:
    try:
        v = float(df.loc[idx, col])
    except Exception:
        v = None
    return {
        "idx": int(idx),
        "date": format_date_to_str(df.loc[idx, "date"]),
        "ma60": None if v is None or pd.isna(v) else round(v, 4),
    }


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    if df is None or df.empty or d0_idx is None:
        return _empty()

    df = df.copy().reset_index(drop=True)
    d0_idx = int(d0_idx)
    if d0_idx < 0 or d0_idx >= len(df):
        return _empty()

    col = _col(df)
    if col is None:
        return _empty()

    for k in ("strides", "despike_pct", "flat_pct", "confirm"):
        if k not in params:
            raise ValueError(f"❌ 缺少参数：{k}")
    strides = int(params["strides"])
    despike_pct = float(params["despike_pct"])
    flat_pct = float(params["flat_pct"])
    confirm = int(params["confirm"])

    m = _series(df, col)[: d0_idx + 1]          # 只取 d0 及之前
    if len(m) <= strides:
        return _empty()

    segs = _despike(_segments(_diffs(m, strides), strides, d0_idx), despike_pct)
    piv = _pivots(m, segs, confirm)

    # 末段收口在 d0：最后拐点之后若还有距离，补一个锚点
    if piv and piv[-1]["idx"] < d0_idx:
        up = bool(segs and segs[-1]["cum"] > 0)
        piv.append({"kind": "h" if up else "l", "idx": d0_idx})

    pivots_out = [{"kind": p["kind"], "point": _point(df, p["idx"], col)} for p in piv]

    seg_out = []
    for k in range(len(piv) - 1):
        info = _label(m, piv[k]["idx"], piv[k + 1]["idx"], flat_pct)
        if info is None:
            continue
        seg_out.append({
            "from_idx": piv[k]["idx"], "to_idx": piv[k + 1]["idx"],
            "per_bar": info["per_bar"], "label": info["label"],
        })

    return {
        "pre_stage_segments": seg_out,
        "pre_stage_pivots": pivots_out,
        "pre_stage_label": seg_out[-1]["label"] if seg_out else None,
    }


CONTRACT = {
    # ── 主干 7 键 ──
    "display_name": "d0 前 ma60 形态",
    "slot": "pre_stage",
    "run_mode": "prev_test",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {
        "strides": {"type": "number", "default": 5, "desc": "采样步长（根）"},
        "despike_pct": {"type": "number", "default": 1.0, "desc": "毛刺门槛：strides 根差分绝对值（%）"},
        "flat_pct": {"type": "number", "default": 0.2, "desc": "平盘门槛：每根平均变动绝对值（%）"},
        "confirm": {"type": "number", "default": 4, "desc": "拐点前后确认根数"},
    },
    "emit": [
        {"key": "pre_stage_segments", "label": "D0 前段列表"},
        {"key": "pre_stage_pivots", "label": "D0 前拐点链"},
        {"key": "pre_stage_label", "label": "D0 前段形态"},
    ],
}
