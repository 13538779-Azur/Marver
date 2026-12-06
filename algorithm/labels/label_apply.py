# -*- coding: utf-8 -*-
"""algorithm/labels/label_apply.py —— 打标签（冒烟用）。

职责边界
  只做：把定义域作用到一小批行上，算出每条标签的真假。
  不做：不落表、不写盘、不校验定义域（label_defs.check 做）、不碰业务数据表、不读文件。

输入
  rows：list[dict]，每行是 rail 名 → 值
        一般 rail：数值（如 {"close_pct": 3.2}）
        rail_boolean 组：{tier: bool}（如 {"boolean": {"close_eq_high": True}}）
        也可以是 pandas DataFrame，按其列名取值。
  defs：label_defs.build 的产物

输出
  [ {label_key: bool} , ... ]   —— 一行一条，键就是标签 key；level < 2 的标签不输出。

role: 打标签冒烟：把定义域作用到一小批行上，算出每条标签的真假
not_do: 不落表、不写盘、不校验定义域（label_defs.check）、不读文件、不碰业务数据表
surface: apply(rows, defs) -> list[dict]
debt: 未见（58 行，只做内存计算）
"""
from __future__ import annotations

from .label_classify import fold, rule, topo


def apply(rows, defs: dict) -> list[dict]:
    recs = rows.to_dict("records") if hasattr(rows, "to_dict") else list(rows)
    labels = defs.get("labels") or {}
    order = topo(labels)
    keep = [k for k in order if _level(k, labels, defs) >= 2]

    out: list[dict] = []
    for rec in recs:
        vals = _values(rec, defs)
        results: dict = {}
        for key in order:
            results[key] = rule(labels[key]["rule"], vals, results)
        out.append({k: bool(results.get(k)) for k in keep})
    return out


def _values(rec: dict, defs: dict) -> dict:
    """一行 → {"rail.tier": True}。同一 rail 多档命中时保留最先命中（fold 已保证只返回一个）。"""
    vals: dict = {}
    for rail, rd in (defs.get("rails") or {}).items():
        if rail not in rec:
            continue
        if rd.get("side") == "fact":
            for tier, hit in (rec[rail] or {}).items():
                if hit:
                    vals[f"{rail}.{tier}"] = True
            continue
        tier = fold(rec[rail], rail, defs)
        if tier:
            vals[f"{rail}.{tier}"] = True
    return vals


def _level(key: str, labels: dict, defs: dict) -> int:
    from .label_classify import grade
    return grade(labels[key]["rule"], defs)
