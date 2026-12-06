# -*- coding: utf-8 -*-
"""compare.py —— 两份产物对比

只有两种用法：
  1 同一算法、不同配置
  2 不同算法、同一配置
输入可以是统计函数的输出物（dict），也可以是 json 文本。只报差异，不做裁决。

role: 两份产物对比：只报差异，不做裁决
not_do: 不取数、不评优劣、不产出文案
surface: _compare(a, b) -> dict（a、b 可为 dict 或 json 文本）
debt: 未见（91 行，仅 json 解析与数值比较）
"""
import json
from numbers import Number


def _compare(a, b):
    def as_dict(x):
        """dict 直接用；json 文本解析；其他类型明确报错，不做猜测"""
        if isinstance(x, str):
            x = json.loads(x)
        if not isinstance(x, dict):
            raise TypeError("compare 需要 dict 或 json 文本")
        return x

    def is_seq(v):
        return isinstance(v, (list, tuple))

    def rel(x, y):
        """相对差以 x 为基准；x 为 0 或非数值时不给"""
        if isinstance(x, Number) and isinstance(y, Number) and x:
            return float((y - x) / x)
        return None

    def seq_diff(xs, ys):
        n = min(len(xs), len(ys))
        pos = [i for i in range(n) if xs[i] != ys[i]]
        pairs = [(xs[i], ys[i]) for i in range(n)
                 if isinstance(xs[i], Number) and isinstance(ys[i], Number)]
        return {
            "len_a": len(xs),
            "len_b": len(ys),
            "diff_count": len(pos) + abs(len(xs) - len(ys)),
            "first_diff_pos": pos[0] if pos else (-1 if len(xs) == len(ys) else n),
            "max_abs_diff": max((abs(y - x) for x, y in pairs), default=None),
        }

    A = as_dict(a)
    B = as_dict(b)

    only_a = sorted(set(A) - set(B))
    only_b = sorted(set(B) - set(A))

    scalar, seq = [], []
    for k in sorted(set(A) & set(B)):
        va, vb = A[k], B[k]

        if is_seq(va) and is_seq(vb):
            d = seq_diff(va, vb)
            if d["diff_count"]:
                seq.append({"key": k, **d})
            continue

        if va == vb:
            continue

        row = {"key": k, "a": va, "b": vb}
        if isinstance(va, Number) and isinstance(vb, Number):
            row["abs_diff"] = float(vb - va)
            r = rel(va, vb)
            if r is not None:
                row["rel_diff"] = r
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
    "params": {},
    "emit": ["same", "only_a", "only_b", "scalar_diff", "seq_diff"],
    "depend_on": [],
    "rules": [
        "入参两份产物，dict 或 json 文本均可",
        "只报差异，不裁决谁对",
        "同一算法不同配置 / 不同算法同一配置，一视同仁",
    ],
}
