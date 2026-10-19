# -*- coding: utf-8 -*-
"""通用收益分布对比

调用方传入 DataFrame，本模块只做统计 + 打印，不查库。
"""

import pandas as pd

from strategy.common.gain_eval import classify_eva
from strategy.common.params_com import get_ge_params


GAIN_ORDER = ["S", "A", "B", "C", "D"]


def _a1_split_value(v, threshold):
    """一位数编码按 A1 阈值拆分。

    "0"~"3" → "0~3"
    "4"+    → "4+"
    非一位数  → 原值
    """
    s = str(v)
    if len(s) == 1 and s.isdigit():
        n = int(s)
        return f"0~{threshold-1}" if n < threshold else f"{threshold}+"
    return s


def _gain_tag(cum, p):
    """收益数值 → 收益档 S/A/B/C/D。"""
    if cum is None or pd.isna(cum):
        return None
    return classify_eva(float(cum), p)


def _aux_mean(sub, aux_field):
    """辅助字段均值；无 → None。"""
    if aux_field is None or aux_field not in sub.columns:
        return None
    vals = pd.to_numeric(sub[aux_field], errors="coerce").dropna()
    if len(vals) == 0:
        return None
    return float(vals.mean())


def _print_dist(df, gain_field, p, aux_field=None, pad=""):
    n_total = len(df)
    if n_total == 0:
        print(f"{pad}(空)")
        return

    counts = {k: 0 for k in GAIN_ORDER}
    for cum in df[gain_field]:
        tag = _gain_tag(cum, p)
        if tag in counts:
            counts[tag] += 1

    show_aux = aux_field is not None and aux_field in df.columns

    for tag in GAIN_ORDER:
        n = counts[tag]
        pct = n / n_total * 100
        line = f"{pad}{tag}  {n:>5} 支  {pct:>6.2f}%"
        if show_aux and n > 0:
            sub = df[df[gain_field].apply(lambda x: _gain_tag(x, p) == tag)]
            m = _aux_mean(sub, aux_field)
            if m is not None:
                line += f"   平均{aux_field}: {m:.2f}"
        print(line)


def compare(df, group_field=None, gain_field="Cum_t01", aux_field=None,
            p=None, title=None, indent=2,
            a1_split=False, a1_threshold=3):
    """打印收益分布。

    df            : 调用方拼好的 DataFrame
    group_field   : 按哪一列分组；None → 不分组
    gain_field    : 收益字段（默认 Cum_t01）
    aux_field     : 辅助字段（如 Cum_Dv_t01），每档显示均值；None 或不存在 → 不显示
    p             : eva_* 阈值；None → get_ge_params()
    title         : 标题
    indent        : 缩进空格数
    a1_split      : True → 一位数编码按 a1_threshold 拆两档
    a1_threshold  : A1 阈值（默认 3）
    """
    if p is None:
        p = get_ge_params()

    pad = " " * indent

    if title:
        print(title)

    if group_field is None:
        _print_dist(df, gain_field, p, aux_field=aux_field, pad=pad)
        return

    if a1_split and group_field is not None:
        df = df.copy()
        df[group_field] = df[group_field].apply(
            lambda v: _a1_split_value(v, a1_threshold))

    total = len(df)
    for gval, sub in df.groupby(group_field, sort=False):
        pct = len(sub) / total * 100 if total else 0.0
        print(f"{pad}[{group_field}={gval}] {len(sub)} 支 / 占比 {pct:.2f}%")
        _print_dist(sub, gain_field, p, aux_field=aux_field, pad=pad + "  ")
        print()
