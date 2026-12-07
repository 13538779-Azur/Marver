# -*- coding: utf-8 -*-
"""shape_verify.py —— d0 前后 ma60 形态与拐点

第一层  锚点：d0-days / d0 / d0+days（days 唯一主观参数，两侧越界截断）
第二层  左右两段各出一个点
          段内已有更极端 → 直接取该点
          段内没有       → 按 step_length 向外延伸，停在破坏单调的前一根，confirm 修正
第三层  左右两点四种关系
          左 high + 右 low  → mono_down
          左 low  + 右 high → mono_up
          左 high + 右 high → V
          左 low  + 右 low  → A
第四层  只有 V / A 在左右两点之间补一点（取极值，不做 confirm）

role: 形态定义 + 拐点定位
not_do: 不落盘、不改 context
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


def _point(df, col, idx):
    v = float(df.loc[idx, col])
    return {
        "idx": int(idx),
        "date": format_date_to_str(df.loc[idx, "date"]),
        "ma60": None if pd.isna(v) else v,
    }


def _scan(m, anchor, step, want_high, direction):
    """从 anchor 向外按 step 延伸，返回最后一个仍保持单调的点。"""
    k = anchor
    n = len(m) - 1
    while True:
        nxt = k + direction * step
        if nxt < 0 or nxt > n:
            return k
        if want_high:
            if m[nxt] <= m[k]:
                return k
        else:
            if m[nxt] >= m[k]:
                return k
        k = nxt


def _confirm(m, idx, want_high, r):
    lo = max(0, idx - r)
    hi = min(len(m) - 1, idx + r)
    keys = range(lo, hi + 1)
    if want_high:
        return max(keys, key=lambda k: m[k])
    return min(keys, key=lambda k: m[k])


def _side(m, anchor, outer, step, r, to_right):
    """一侧段出一个点，返回 (idx, is_high)。"""
    want_high = m[outer] > m[anchor]
    lo, hi = (anchor, outer) if to_right else (outer, anchor)
    cand = range(lo + 1, hi)
    if len(cand) > 0:
        if want_high:
            best = max(cand, key=lambda k: m[k])
            hit = m[best] > m[anchor]
        else:
            best = min(cand, key=lambda k: m[k])
            hit = m[best] < m[anchor]
        if hit:
            return best, want_high
    idx = _scan(m, anchor, step, want_high, 1 if to_right else -1)
    return _confirm(m, idx, want_high, r), want_high


def _run(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    if df is None or df.empty:
        raise ValueError("❌ shape_verify 入参 df 为空")
    if d0_idx is None:
        raise ValueError("❌ shape_verify 缺少 d0_idx")
    for key in ("shape_verify_days", "step_length"):
        if key not in params:
            raise ValueError(f"❌ 缺少参数：{key}")

    days = int(params["shape_verify_days"])
    step = int(params["step_length"])
    r = step - 1

    df = df.copy().reset_index(drop=True)
    col = _col(df)
    if col is None:
        raise ValueError("❌ shape_verify 数据中没有 ma60 列")

    n = len(df)
    d0 = int(d0_idx)
    lo_i = max(d0 - days, 0)
    hi_i = min(d0 + days, n - 1)
    if lo_i >= d0 or hi_i <= d0:
        raise ValueError(f"❌ shape_verify 窗口溢出：d0={d0} days={days} n={n}")
    m = [float(df.loc[k, col]) for k in range(n)]

    x, y, z = m[lo_i], m[d0], m[hi_i]
    if x == y or y == z or x == z:
        raise ValueError(f"❌ shape_verify 三点存在相等：{x} / {y} / {z}")

    li, l_high = _side(m, d0, lo_i, step, r, to_right=False)
    ri, r_high = _side(m, d0, hi_i, step, r, to_right=True)
    a, b = (li, ri) if li <= ri else (ri, li)
    gap = range(a + 1, b)

    if l_high and not r_high:
        label, highs, lows = "mono_down", [li], [ri]
    elif not l_high and r_high:
        label, highs, lows = "mono_up", [ri], [li]
    elif l_high and r_high:
        mid = min(gap, key=lambda k: m[k]) if gap else a
        label, highs, lows = "shape_V", [a, b], [mid]
    else:
        mid = max(gap, key=lambda k: m[k]) if gap else a
        label, highs, lows = "shape_A", [mid], [a, b]

    return {
        "ma60_pivot_high": [_point(df, col, k) for k in sorted(highs)],
        "ma60_pivot_low": [_point(df, col, k) for k in sorted(lows)],
        "shape_label": label,
    }


CONTRACT = {
    "display_name": "d0 前后 ma60 形态与拐点",
    "slot": "shape_verify",
    "run_mode": "fore_cast",
    "flow_verify": "main_pipeline",
    "reads": [],
    "depend_on": ["d0_idx"],
    "params": {
        "shape_verify_days": {"type": "number", "desc": "锚点跨度：d0 前后各取多少根（唯一主观参数）"},
        "step_length": {"type": "number", "desc": "向外延伸的采样步长（根），confirm = step_length - 1"},
    },
    "emit": [
        {"key": "ma60_pivot_high", "label": "高点拐点"},
        {"key": "ma60_pivot_low", "label": "低点拐点"},
        {"key": "shape_label", "label": "形态"},
    ],
}
