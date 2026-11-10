# -*- coding: utf-8 -*-
"""kline_shape.py —— K线形态：实体/上影/下影排序，算主导度与边缘度，判 9 个形态标签"""
import pandas as pd


def calc_kline_shape(df: pd.DataFrame, p: dict | None = None) -> pd.DataFrame:
    """追加 dominance / edge / max_type / mid_type 四列。

    body   = 收盘 - 开盘（带符号）
    upper  = 最高 - max(开盘, 收盘)
    lower  = min(开盘, 收盘) - 最低

    三者取绝对值排序为 Max / Mid / Min：
      dominance = Max / (Mid + Min)
      edge      = Min / (Max + Mid)
      max_type  = "body" / "upper" / "lower"
      mid_type  = 同理
    """
    p = p or {}
    out = df.copy()

    body = out["close"] - out["open"]
    upper = out["high"] - out[["open", "close"]].max(axis=1)
    lower = out[["open", "close"]].min(axis=1) - out["low"]

    abs_body, abs_upper, abs_lower = body.abs(), upper.abs(), lower.abs()

    stack = pd.concat(
        [abs_body.rename("body"), abs_upper.rename("upper"), abs_lower.rename("lower")],
        axis=1,
    )
    types = ["body", "upper", "lower"]

    max_type, mid_type, min_type = [], [], []
    dominance, edge = [], []
    for _, row in stack.iterrows():
        vals = row.values
        order = vals.argsort()[::-1]          # 降序：Max, Mid, Min
        mx, md, mn = vals[order[0]], vals[order[1]], vals[order[2]]
        max_type.append(types[order[0]])
        mid_type.append(types[order[1]])
        min_type.append(types[order[2]])
        denom_d = md + mn
        denom_e = mx + md
        dominance.append(round(mx / denom_d, 4) if denom_d > 0 else None)
        edge.append(round(mn / denom_e, 4) if denom_e > 0 else None)

    out["dominance"] = dominance
    out["edge"] = edge
    out["max_type"] = max_type
    out["mid_type"] = mid_type
    out["min_type"] = min_type
    return out


def classify_kline_shape(df: pd.DataFrame, p: dict | None = None) -> pd.DataFrame:
    """在 calc_kline_shape 的基础上，追加 9 个 k_* 布尔列。

    阈值：
      dom_dominant = 2.0   （主导）
      edge_extreme = 0.05  （极值/准极值）
      edge_heavy   = 0.10  （博弈）
    """
    p = p or {}
    dom = p.get("k_dominance_threshold", 2.0)
    edge_ext = p.get("k_edge_extreme", 0.05)
    edge_hv = p.get("k_edge_heavy", 0.10)

    d = calc_kline_shape(df, p)

    upper_zero = (d["high"] - d[["open", "close"]].max(axis=1)).abs() < 1e-9
    lower_zero = (d[["open", "close"]].min(axis=1) - d["low"]).abs() < 1e-9

    d["k_marubozu"] = upper_zero & lower_zero
    d["k_marubozu_near"] = d["edge"] <= edge_ext

    dominant = d["dominance"] >= dom
    d["k_body_dominant"] = dominant & (d["max_type"] == "body")
    d["k_upper_dominant"] = dominant & (d["max_type"] == "upper")
    d["k_lower_dominant"] = dominant & (d["max_type"] == "lower")

    heavy = (d["dominance"] < dom) & (d["edge"] <= edge_hv)
    pair = set(zip(d["max_type"], d["mid_type"]))
    d["k_upper_heavy"] = heavy & d.apply(
        lambda r: {r["max_type"], r["mid_type"]} == {"upper", "body"} and r["min_type"] == "lower", axis=1
    )
    d["k_lower_heavy"] = heavy & d.apply(
        lambda r: {r["max_type"], r["mid_type"]} == {"lower", "body"} and r["min_type"] == "upper", axis=1
    )
    d["k_long_legged"] = heavy & d.apply(
        lambda r: {r["max_type"], r["mid_type"]} == {"upper", "lower"} and r["min_type"] == "body", axis=1
    )
    return d