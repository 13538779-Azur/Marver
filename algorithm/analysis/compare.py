# -*- coding: utf-8 -*-
"""compare.py —— 两份产物对比

只有两种用法：
  1 同一算法、不同配置
  2 不同算法、同一配置
输入可以是统计函数的输出物（dict），也可以是 json 文本。只报差异，不做裁决。
"""
import json
from numbers import Number


def _as_dict(x):
    """dict 直接用；json 文本解析；其他类型明确报错，不做猜测"""
    if isinstance(x, str):
        x = json.loads(x)
    if not isinstance(x, dict):
        raise TypeError("compare 需要 dict 或 json 文本")
    return x


def _is_seq(v):
    return isinstance(v, (list, tuple))


def _rel(a, b):
    """相对差以 a 为基准；a 为 0 或非数值时不给"""
    if isinstance(a, Number) and isinstance(b, Number) and a:
        return float((b - a) / a)
    return None


def _seq_diff(a, b):
    n = min(len(a), len(b))
    pos = [i for i in range(n) if a[i] != b[i]]
    pairs = [(a[i], b[i]) for i in range(n)
             if isinstance(a[i], Number) and isinstance(b[i], Number)]
    return {
        "len_a": len(a),
        "len_b": len(b),
        "diff_count": len(pos) + abs(len(a) - len(b)),
        "first_diff_pos": pos[0] if pos else (-1 if len(a) == len(b) else n),
        "max_abs_diff": max((abs(y - x) for x, y in pairs), default=None),
    }


def _compare(a, b):
    A = _as_dict(a)
    B = _as_dict(b)

    only_a = sorted(set(A) - set(B))
    only_b = sorted(set(B) - set(A))

    scalar, seq = [], []
    for k in sorted(set(A) & set(B)):
        va, vb = A[k], B[k]

        if _is_seq(va) and _is_seq(vb):
            d = _seq_diff(va, vb)
            if d["diff_count"]:
                seq.append({"key": k, **d})
            continue

        if va == vb:
            continue

        row = {"key": k, "a": va, "b": vb}
        if isinstance(va, Number) and isinstance(vb, Number):
            row["abs_diff"] = float(vb - va)
            rel = _rel(va, vb)
            if rel is not None:
                row["rel_diff"] = rel
        scalar.append(row)

    return {
        "same": not (only_a or only_b or scalar or seq),
        "only_a": only_a,
        "only_b": only_b,
        "scalar_diff": scalar,
        "seq_diff": seq,
    }


_compare.__contract__ = {
    "display_name": "产物对比",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["same", "only_a", "only_b", "scalar_diff", "seq_diff"],
    "depend_on": [],
    "rules": [
        "入参两份产物，dict 或 json 文本均可",
        "只报差异，不裁决谁对",
        "同一算法不同配置 / 不同算法同一配置，一视同仁",
    ],
}
