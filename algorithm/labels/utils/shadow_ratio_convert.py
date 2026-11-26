# -*- coding: utf-8 -*-
"""shadow_ratio_convert.py —— 实体 / 上影 / 下影三个占比的“剩余上限”换算。

三者同属一根 K 线的几何分解（分母都是全幅 high-low），合计 100%：
    body + upper + lower = 100
给出其中 1 个或 2 个，剩下的可取上限 = 100 - 已知之和；三个都给时只做和校验。

纯标量工具：不产数据列，只在标签定义里使用。容差 ±0.02。
"""
from __future__ import annotations

RATIO_KEYS = ("body", "upper", "lower")
TOL = 0.02


def shadow_ratio_convert(
    body: float | None = None,
    upper: float | None = None,
    lower: float | None = None,
    tol: float = TOL,
) -> dict:
    """按已给的 1~2 个比值，反推剩余部分的上限。

    返回 {"rest": 剩余上限, "unknown": 未给的键, "total": 已知之和, "ok": 是否在容差内}
    已知之和超过 100% 且超出容差时 rest=None、ok=False。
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
    ok = abs(total + (0 if unknown else 0) - 100) <= tol if not unknown else True
    return {"rest": max(rest, 0.0), "unknown": unknown, "total": total, "ok": ok}


shadow_ratio_convert.__contract__ = {
    "display_name": "影子占比剩余上限",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": [],
    "depend_on": [],
    "rules": [],
}
