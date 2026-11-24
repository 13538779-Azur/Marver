# -*- coding: utf-8 -*-
"""feed.py —— DAG 初始上下文取数（本地 DB）"""
from __future__ import annotations

from infra.core import db


def fetch_df(code: str):
    """单票日线，列名与 User_daily 一致（date/open/high/low/close/ma60...）"""
    df = db.query(
        "SELECT * FROM User_daily WHERE code = %s ORDER BY date ASC",
        (code,), as_df=True,
    )
    if df is None or df.empty:
        raise ValueError(f"❌ User_daily 无 {code} 的数据")
    return df.reset_index(drop=True)
