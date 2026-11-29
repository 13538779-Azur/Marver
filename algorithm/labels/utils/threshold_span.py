# -*- coding: utf-8 -*-
"""threshold_span.py —— 档位阈值的「区间合并」：已选档位 → 一段连续区间。

用于标签定义的全部 14 个组（价格 / 影线 / 占比 / 振幅 / 实体 / 换手 / 布尔），
与具体业务族无关，只做几何：

    一组档位是按阈值排好序的序列（升序或降序，由数据决定）；
    一列里连选多档，业务含义是**一个区间**，不是若干孤立点；
    所以对外只需要两件事：这段落覆盖到序列的哪一段（索引），以及它的数值边界。

不预设
    不假设 100% 这类总量、不假设降序。
    只做数值区间合并：档位必须有阈值，布尔这类无阈值的组不归本工具（直接报错，不静默兜底）。
    开放端（档 0 上方的 > / 末档下方的 <）用 outer=None 表达，由调用方自行解释。

纯函数：不读文件、不产数据列、不碰业务表。
"""
from __future__ import annotations

import math


def normalize_tiers(tiers) -> list[tuple[str, float]]:
    """归一化档位表，保持传入次序。支持 dict 或 (name, value)，阈值缺省为 None。"""
    out: list[tuple[str, float | None]] = []
    for t in tiers or []:
        if isinstance(t, dict):
            name = t.get("tier") or t.get("key")
            raw = t.get("boundary", t.get("param_num", t.get("threshold")))
        else:
            name = t[0] if len(t) > 0 else None
            raw = t[1] if len(t) > 1 else None
        if not name:
            raise ValueError("❌ 档位缺 tier 名")
        if raw is None:
            raise ValueError(f"❌ 档位 {name} 缺阈值：本工具只做数值区间合并")
        out.append((str(name), float(raw)))
    return out


def merge_span(selected, tiers) -> dict:
    """已选档位 → 序列上的一段区间。

    返回
        lo_idx / hi_idx     区间在档位序列中的下标（含端点）
        lo_tier / hi_tier   两端档名
        count               不同档位个数
        contiguous          是否首尾相接无缺口
        direction           "desc" / "asc" / None（无阈值组）
        outer               区间外侧端的上一个阈值；覆盖到档 0 时为 None（开放端）
        inner               区间内侧端的阈值（= hi_idx 档自身的阈值）
        low / high          段内阈值的数值下界与上界；无阈值组为 None
        whole               是否覆盖了整组全部档位
        empty               是否空选
    """
    order = normalize_tiers(tiers)
    if not order:
        raise ValueError("❌ 档位表为空")
    pos = {name: i for i, (name, _) in enumerate(order)}
    vals = [v for _, v in order]

    idx: list[int] = []
    for s in selected or []:
        i = pos.get(s)
        if i is None:
            raise ValueError(f"❌ 档位不在表内：{s}")
        idx.append(i)

    if len(vals) >= 2:
        direction = "desc" if vals[0] > vals[-1] else "asc"
    else:
        direction = None

    if not idx:
        return {"lo_idx": None, "hi_idx": None, "lo_tier": None, "hi_tier": None,
                "count": 0, "contiguous": True, "direction": direction,
                "outer": None, "inner": None, "low": None, "high": None,
                "whole": False, "empty": True}

    lo, hi = min(idx), max(idx)
    picked = [vals[i] for i in sorted(set(idx))]
    inner = vals[hi]
    outer = vals[lo - 1] if lo > 0 else None

    return {
        "lo_idx": lo,
        "hi_idx": hi,
        "lo_tier": order[lo][0],
        "hi_tier": order[hi][0],
        "count": len(set(idx)),
        "contiguous": set(idx) == set(range(lo, hi + 1)),
        "direction": direction,
        "outer": outer,
        "inner": inner,
        "low": min(picked) if picked else None,
        "high": max(picked) if picked else None,
        "whole": lo == 0 and hi == len(order) - 1,
        "empty": False,
    }


def span_bounds(selected, tiers, bottom: float | None = None) -> tuple[float, float]:
    """数值边界 (low, high)，便于直接做大小比较。

    开放端按方向补：降序组覆盖档 0 时 high=+inf，升序组覆盖档 0 时 low=-inf；
    末档下沿同理，bottom 可显式给下界（如 0）。
    """
    sp = merge_span(selected, tiers)
    if sp["empty"]:
        return (-math.inf, math.inf)
    low, high = sp["low"], sp["high"]
    if sp["outer"] is None:
        if sp["direction"] == "desc":
            high = math.inf
        elif sp["direction"] == "asc":
            low = -math.inf
    if sp["whole"]:
        if sp["direction"] == "desc":
            low = -math.inf if bottom is None else bottom
        elif sp["direction"] == "asc":
            high = math.inf
    return (low, high)


merge_span.__contract__ = {
    "display_name": "阈值区间合并",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": [],
    "depend_on": [],
    "rules": [],
}
