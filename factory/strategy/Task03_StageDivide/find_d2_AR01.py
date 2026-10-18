# -*- coding: utf-8 -*-
"""D2 找法 AR01 —— 根据 i 选 n，MA(n) 之后不新低"""

import pandas as pd


CONFIG_NAME = "AR01"


def _cfg(p):
    return p["d2_configs"][CONFIG_NAME]


def pick_ta_n(n, p):
    """根据区间天数 n 选 TA_n。"""
    if n is None:
        return None
    c = _cfg(p)
    return c["ta_n_small"] if n < c["n_mid"] else c["ta_n_big"]


def find_d2(df_turn, d1_idx, d0x_idx, n):
    """从 D1 往 D0x 扫，找第一个满足条件的 i 作为 D2。

    条件：[i, D0x] 内 MA(n) 都 >= MA(n)[i]。

    df_turn 列：换手率
    """
    ma = df_turn["换手率"].rolling(n, min_periods=n).mean()

    for i in range(d1_idx, d0x_idx + 1):
        v = ma.iloc[i]
        if pd.isna(v):
            continue
        after = ma.iloc[i:d0x_idx + 1].dropna()
        if len(after) == 0:
            continue
        if (after >= v).all():
            return i
    return None
