# -*- coding: utf-8 -*-
"""Task4 · T4 D0后分析 —— 调度"""

import pandas as pd

from strategy.Task04_D0After.Params_T04 import get_params
from strategy.Task04_D0After.Strategy_T04 import find_signal
from strategy.Task04_D0After.Manifest_T04 import MANIFEST

TASK_NAME  = "T04"
TASK_ORDER = 4
TASK_DESC  = "D0后分析"


def run(ctx: dict) -> dict:
    from infrastructure.core.loader import get_field, query, params_changed
    from infrastructure.core.output import prepare, write

    p = get_params()
    prepare(MANIFEST)

    # ── 跳过判断 ──
    cur_snap  = ctx.get("cur_snapshot")
    last_snap = ctx.get("last_snapshot")
    upstream_ran = "T03" in ctx.get("ran_tasks", set())
    if (cur_snap is not None
            and not params_changed(TASK_NAME, last_snap, cur_snap)
            and not upstream_ran):
        n_null = query(
            "SELECT COUNT(*) FROM `User_base` "
            "WHERE T3_d2 IS NOT NULL AND T4_type IS NULL",
        )[0][0]
        if n_null == 0:
            print(f"[{TASK_NAME}] 参数未变、输出已有，跳过")
            passed = query(
                "SELECT code FROM `User_base` "
                "WHERE T4_type IN ('A','B')",
                as_df=True,
            ).to_dict("records")
            return {"_skipped": True, "d0_after": passed}

    # 1. 从 ctx 取 T3 名单
    stage = ctx.get("stage_divide")
    if not stage:
        stage = query("SELECT code FROM `User_base`", as_df=True).to_dict("records")
    print(f"[{TASK_NAME}] 待跑 {len(stage)} 支")

    if not stage:
        return {"d0_after": []}

    codes = [r["code"] for r in stage]

    # 2. 四级缓存取数：收盘 / 换手率TR / TA3 / TA5
    print(f"[{TASK_NAME}] 取数（收盘 / 换手率TR / TA3 / TA5）...")
    df_all = get_field(
        ctx, ["收盘", "换手率TR", "TA3", "TA5"],
        codes=codes,
        start=ctx["time_range"]["start"],
    )
    print(f"[{TASK_NAME}] {len(df_all)} 行，分组 ...")
    grouped = {code: g.reset_index(drop=True)
               for code, g in df_all.groupby("code", sort=False)}

    # 3. 逐股
    results = []
    for r in stage:
        code = r["code"]
        d0x  = r.get("d0x")
        df   = grouped.get(code)

        base = {"code": code, "type": "D", "date": None,
                "gap": None, "chg": None, "ratio": None}

        if df is None or len(df) == 0 or d0x is None:
            results.append(base)
            continue

        d = df.copy()

        m = d["日期"] == d0x
        if not m.any():
            results.append(base)
            continue

        d0x_idx = int(d.index[m][0])
        sig = find_signal(d, d0x_idx, p)

        base.update({
            "type":  sig["type"],
            "date":  sig["date"],
            "gap":   sig["gap"],
            "chg":   sig["chg"],
            "ratio": sig["ratio"],
        })
        results.append(base)

    # 4. 统计
    counts = {}
    for r in results:
        counts[r["type"]] = counts.get(r["type"], 0) + 1
    print(f"[{TASK_NAME}] 完成 {len(results)} 支")
    for label in ["A", "B", "D"]:
        print(f"  {label:<6} {counts.get(label, 0)} 支")

    # 5. 落盘
    out_df = pd.DataFrame(results).rename(columns={
        "type": "T4_type", "date": "T4_date", "gap": "T4_gap",
        "chg": "T4_chg", "ratio": "T4_ratio",
    })
    write(MANIFEST, out_df)
    print(f"[{TASK_NAME}] 落盘完成")

    # 6. 交下游
    passed = [r for r in results if r["type"] in ("A", "B")]
    print(f"[{TASK_NAME}] 进入下一轮 {len(passed)} 支")

    return {"d0_after": passed}