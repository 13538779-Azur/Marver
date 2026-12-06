# -*- coding: utf-8 -*-
"""shadow_ratio_convert.py —— 实体 / 上影 / 下影三组占比的「剩余上限」。

三者同属一根 K 线（分母 high-low），合计 100%：
    body + upper + lower = 100

一条轨可以连选多档，业务上是一段**区间**，所以每一部分参与计算的不是某一档的阈值，
而是该段区间的上界：
    覆盖到档 0（> 首档）  → 上界 = 100（上不封顶，整份额度占满）
    其余                 → 上界 = 区间外侧端上一档的阈值

区间合并的唯一来源是 threshold_span.merge_span，本文件不再自己相加档位阈值，
也不重复实现"哪一档算外沿"。容差 ±0.02。

role: 实体 / 上影 / 下影三组占比的剩余上限换算：按区间上界取各轨上限、算剩余、校验三组约束
not_do: 不取数、不判业务档、不出画布口径、不写盘
surface: upper_of_span / shadow_ratio_remaining / shadow_ratio_from_selections / shadow_ratio_convert / tier_caps / display_upper / shadow_ratio_blocked
debt: 未见（172 行纯函数）
"""
from __future__ import annotations

from algorithm.labels.utils.threshold_span import merge_span

RATIO_KEYS = ("body", "upper", "lower")
TOL = 0.02
CAP = 100.0
RATIO_RAILS = ("kline_body_ratio", "upper_shadow_ratio", "lower_shadow_ratio")


def upper_of_span(span: dict | None, cap: float = CAP) -> float:
    """一组占比区间的占用上界：空的算 0，覆盖档 0 的算满额。"""
    if not span or span.get("empty", True):
        return 0.0
    if span.get("outer") is None:      # 覆盖到档 0：上不封顶
        return float(cap)
    return float(span["outer"])


def shadow_ratio_remaining(
    spans: dict,
    tol: float = TOL,
    cap: float = CAP,
) -> dict:
    """三组区间 → 剩余上限。

    spans: {"body": merge_span(...), "upper": ..., "lower": ...}，None 表示该组未选。
    返回 {rest, unknown, used, ok, msg?}；used 是各组上界之和。
    """
    known = {k: v for k, v in (spans or {}).items() if v is not None}
    if not known:
        raise ValueError("❌ 至少给 1 组区间")
    unknown = [k for k in RATIO_KEYS if k not in known]
    used = round(sum(upper_of_span(v, cap) for v in known.values()), 2)
    rest = round(cap - used, 2)
    if rest < -tol:
        return {"rest": None, "unknown": unknown, "used": used, "ok": False,
                "msg": f"上界之和 {used}% 已超出 {cap}%（容差 ±{tol}）"}
    return {"rest": max(rest, 0.0), "unknown": unknown, "used": used, "ok": True}


def shadow_ratio_from_selections(
    selections: dict,
    tiers: dict,
    tol: float = TOL,
    cap: float = CAP,
) -> dict:
    """直接吃「已选档位 + 档位表」，内部走 merge_span，与前端 spanOf 同口径。"""
    spans = {k: merge_span(v, tiers.get(k, [])) for k, v in (selections or {}).items() if v}
    return shadow_ratio_remaining(spans, tol, cap)


def shadow_ratio_convert(
    body: float | None = None,
    upper: float | None = None,
    lower: float | None = None,
    tol: float = TOL,
) -> dict:
    """标量口径：已知 1~2 个具体比值时的剩余上限。

    只用于"人手里已经有一个具体数"的场景；区间约束请用 shadow_ratio_remaining，
    否则 > 首档这种开放区间会被当成点值参与相加。
    """
    given = {k: v for k, v in (("body", body), ("upper", upper), ("lower", lower)) if v is not None}
    if not given:
        raise ValueError("❌ 至少给 1 个比值")
    unknown = [k for k in RATIO_KEYS if k not in given]
    total = round(sum(given.values()), 2)
    rest = round(100 - total, 2)
    if rest < -tol:
        return {"rest": None, "unknown": unknown, "total": total, "ok": False,
                "msg": f"已知之和 {total}% 已超出 100%（容差 ±{tol}）"}
    ok = abs(total - 100) <= tol if not unknown else True
    return {"rest": max(rest, 0.0), "unknown": unknown, "total": total, "ok": ok}


def tier_caps(tiers: list) -> list:
    """每档覆盖的取值上界：首档 100（上不封顶），pivot（=0）档取自身，其余取上一档刻度。"""
    n = len(tiers)
    if not n:
        return []
    nums = [t.get("boundary") for t in tiers]
    pivot = next((i for i, t in enumerate(tiers) if "flat" in str(t.get("tier", ""))), -1)
    if pivot < 0 and nums[n - 1] == 0:
        pivot = n - 1

    out = []
    for k in range(n):
        if nums[k] is None:
            out.append(None)
        elif k == 0:
            out.append(100.0)
        elif k == pivot:
            out.append(float(nums[k]))
        else:
            out.append(float(nums[k - 1]) if nums[k - 1] is not None else None)
    return out


def display_upper(tiers: list, selected: list) -> float:
    """该列已占的最小份额 = 选中最低档的显示上界（>66.66 记 66.66，≤50 记 50，=0 记 0）。"""
    if not selected:
        return 0.0
    pos = {str(t.get("tier")): i for i, t in enumerate(tiers)}
    idx = [pos[s] for s in selected if s in pos]
    if not idx:
        raise ValueError(f"❌ 档位不在表内：{selected}")
    hi = max(idx)
    n = len(tiers)
    pivot = next((i for i, t in enumerate(tiers) if "flat" in str(t.get("tier", ""))), -1)
    if pivot < 0 and n and tiers[n - 1].get("boundary") == 0:
        pivot = n - 1

    if hi == 0:
        v = tiers[0].get("boundary")        # 首档：> 自身刻度
    elif hi == pivot:
        v = tiers[hi].get("boundary")       # =0 档：本身就是 0
    else:
        v = tiers[hi - 1].get("boundary")   # 其余：上一档刻度即显示上界
    return float(v) if isinstance(v, (int, float)) else 0.0


def shadow_ratio_blocked(selections: dict, tiers: dict, cap: float = CAP) -> dict:
    """三组占比 → 每列哪些档放不下（理论边界，不做容差）。

    只要有一列有选就启动约束；没选的列按「该列已占 0」参与计算，也会返回 blocked。
    已占 = 该列 display_upper；剩余 = cap - 其它列已占之和；
    候选档的取值上界超过剩余即不可选。
    """
    joined = {r: s for r, s in (selections or {}).items() if s}
    if not joined:
        return {"used": {}, "rest": {}, "blocked": {}}

    rails = [r for r in RATIO_RAILS if r in (tiers or {})] or list(joined)
    for r in joined:
        if r not in rails:
            rails.append(r)

    used = {r: display_upper(tiers.get(r) or [], sel) for r, sel in joined.items()}
    rest = {}
    blocked = {}
    for r in rails:
        sel = joined.get(r) or []
        spent = sum(v for k, v in used.items() if k != r)
        rest[r] = round(cap - spent, 4)
        caps = tier_caps(tiers.get(r) or [])
        bad = []
        for k, t in enumerate(tiers.get(r) or []):
            tier = str(t.get("tier"))
            if tier in sel:
                continue
            c = caps[k]
            if c is None:
                continue
            if c > rest[r]:
                bad.append(tier)
        blocked[r] = bad
    return {"used": used, "rest": rest, "blocked": blocked}
