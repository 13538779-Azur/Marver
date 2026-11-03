# -*- coding: utf-8 -*-
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import pandas as pd
from Infra.core import db
from Factory.pipeline.R2_Mark_Anchors.step01_find_d0 import step01_find_d0

CODES = ["601086", "603823", "605179", "600127"]

for c in CODES:
    df = db.query(
        "SELECT `日期`,`开盘`,`最高`,`最低`,`收盘`,`MA60` FROM `User_daily` "
        "WHERE `代码`=%s ORDER BY `日期`", (c,), as_df=True)
    if df is None or df.empty:
        print(c, "没数据"); continue
    ctx = {"df": df, "features": {}}
    res = step01_find_d0(ctx, {})
    f = res["features"]
    print(f"{c} rows={len(df)} -> {f}")
