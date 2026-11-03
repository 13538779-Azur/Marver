# -*- coding: utf-8 -*-
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
import pandas as pd
from Infra.core import db
from Factory.pipeline.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.pipeline.R2_Mark_Anchors.step02_find_d1 import step02_find_d1
from Factory.pipeline.R2_Mark_Anchors.step05_find_d5 import step05_find_d5

CODES = ["601086", "603823", "605179", "600127"]

for c in CODES:
    df = db.query(
        "SELECT `日期`,`开盘`,`最高`,`最低`,`收盘`,`MA60` FROM `User_daily` "
        "WHERE `代码`=%s ORDER BY `日期`", (c,), as_df=True)
    if df is None or df.empty:
        print(c, "没数据"); continue
    ctx = {"df": df, "features": {}}
    r0 = step01_find_d0(ctx, {})
    ctx["features"].update(r0["features"])
    r1 = step02_find_d1(ctx, {})
    ctx["features"].update(r1["features"])
    r5 = step05_find_d5(ctx, {})
    print(f"--- {c} rows={len(df)}")
    print("  D0:", r0["features"])
    print("  D1:", r1["features"])
    print("  D5:", r5["features"])
