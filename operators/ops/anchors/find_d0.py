# -*- coding: utf-8 -*-
"""find_d0 —— 寻找 D0 锚点。

id 由函数名派生（n + sha1(name)[:10]），脚本不写、不能写。
"""
from __future__ import annotations

import pandas as pd

from infra.contracts.declarer import declarer
from lib.time import format_date_to_str

__contract__ = {
    "display_name": "寻找D0锚点",
    "category": {"type": "function", "kind": "operate", "group": "anchors"},
    "layer": "anchor",
    "status": "active",
    "guard": "both",
    "ingest": [
        {"from": "dataset.df", "fields": ["low", "close", "date"], "required": True},
        {"from": "dataset.df", "fields": ["ma60"], "required": False,
         "note": "特征层字段，缺失时 d0_ma60 返回 null"},
    ],
    "params": [
        {"group": "segment_days", "items": ["segment1_days", "segment2_days"], "required": True},
    ],
    "emit": [
        {"name": "d0_idx", "type": "int"},
        {"name": "d0_date", "type": "date_str"},
        {"name": "d0_close", "type": "float"},
        {"name": "d0_ma60", "type": "float|null", "optional": True},
        {"name": "d0_dist_end", "type": "int"},
    ],
    "rules": [
        {"ref": "rule.low_selection", "desc": "两段窗口各自的低谷，取更低者为锚点"},
    ],
    "refs": ["lib.time.format_date_to_str"],
    "depends_on": ["fill.ma60", "raw.daily"],
    "invalidate": ["原始日线补写或修正", "特征字段重算", "low_selection 口径变更"],
    "boundary": {
        "does": ["在给定窗口内定位唯一锚点", "输出锚点到末端的距离"],
        "not_does": ["分箱统计", "数据补齐", "两种情况并存：入参缺失抛异常，窗口不足返回空"],
    },
}


@declarer(__contract__)
def find_d0(context, params):
    df = context.get("df")
    if df is None or df.empty:
        raise ValueError("缺少输入 df")

    df = df.reset_index(drop=True)
    end_pos = len(df) - 1

    seg = params["segment_days"]
    segment1_days = seg["segment1_days"]
    segment2_days = seg["segment2_days"]

    seg1 = df.iloc[max(0, end_pos - (segment1_days - 1)): end_pos + 1]
    idx1 = seg1["low"].idxmin()
    val1 = float(df.loc[idx1, "low"])

    seg2 = df.iloc[max(0, end_pos - (segment1_days + segment2_days - 1)): end_pos - (segment1_days - 1)]
    if seg2.empty:
        return {}

    idx2 = seg2["low"].idxmin()
    val2 = float(df.loc[idx2, "low"])

    final_idx = idx2 if val2 <= val1 else idx1          # 口径属 rule.low_selection
    d0_dist_end = int(end_pos - final_idx)

    d0_ma60 = None
    if "ma60" in df.columns:
        v = df.loc[final_idx, "ma60"]
        d0_ma60 = None if pd.isna(v) else float(v)

    return {
        "d0_idx": final_idx,
        "d0_date": format_date_to_str(df.loc[final_idx, "date"]),
        "d0_close": float(df.loc[final_idx, "close"]),
        "d0_ma60": d0_ma60,
        "d0_dist_end": d0_dist_end,
    }
