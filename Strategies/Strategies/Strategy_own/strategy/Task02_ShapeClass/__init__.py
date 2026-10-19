# -*- coding: utf-8 -*-
"""Task2 · T2 形态分类 —— 调度"""

import pandas as pd

from strategy.Task02_ShapeClass.Params_T02 import get_params
from strategy.Task02_ShapeClass.Strategy_T02 import evaluate, calc_ma20lt60, build_feature_code
from strategy.common.pick import pick_pass
from strategy.Task02_ShapeClass.Manifest_T02 import MANIFEST

TASK_NAME  = "T02"
TASK_ORDER = 2
TASK_DESC  = "形态分类"


def run(ctx: dict) -> dict:
    from infrastructure.core.loader import get_field, query, params_changed
    from infrastructure.core.output import prepare, write

    p = get_params("T02")
    prepare(MANIFEST)

    # ── 跳过判断 ──
    cur_snap  = ctx.get("cur_snapshot")
    last_snap = ctx.get("last_snapshot")
    upstream_ran = "T01" in ctx.get("ran_tasks", set())
    if (cur_snap is not None
            and not params_changed(TASK_NAME, last_snap, cur_snap)
            and not upstream_ran):
        n_null = query(
            "SELECT COUNT(*) FROM `User_base` "
            "WHERE Eva_t02 IS NULL",
        )[0][0]
        if n_null == 0:
            print(f"[{TASK_NAME}] 参数未变、输出已有，跳过")
            passed = query(
                "SELECT code, Eva_t02, n_t02, "
                "d0x_t02, d1_t02, N_ma20lt60, R_ma20lt60 "
                "FROM `User_base` "
                "WHERE Eva_t02 IS NOT NULL AND Eva_t02 != 'ALT'",
                as_df=True,
            ).to_dict("records")
            return {"_skipped": True, "shape_class": passed}

    # 1. 从 ctx 取 T1 名单
    base = ctx.get("base_pick")
    if not base:
        base = query("SELECT code FROM `User_base`", as_df=True).to_dict("records")
    codes = [r["code"] for r in base]
    print(f"[{TASK_NAME}] 待跑 {len(codes)} 支")

    if not codes:
        return {"shape_class": []}

    # 2. 四级缓存取数：最低 / MA60
    print(f"[{TASK_NAME}] 取数（最低 / MA60）...")
    df_all = get_field(
        ctx, ["最低", "MA20", "MA60"],
        codes=codes,
        start=ctx["time_range"]["start"],
    )
    print(f"[{TASK_NAME}] {len(df_all)} 行，分组 ...")
    grouped = {code: g.reset_index(drop=True)
               for code, g in df_all.groupby("code", sort=False)}

    # 3. 逐股
    results = []
    for code in codes:
        df = grouped.get(code)
        if df is None or len(df) == 0:
            results.append({"code": code, "label": "ALT",
                            "n": None, "d0x": None, "d1": None,
                            "n_ma20lt60": None, "r_ma20lt60": None,
                            "feature_code": "ALT"})
            continue

        label, n, d0x_idx, d1_idx = evaluate(df, p)

        d0x_date = (pd.to_datetime(df.iloc[d0x_idx]["日期"]).date()
                    if d0x_idx is not None else None)
        d1_date  = (pd.to_datetime(df.iloc[d1_idx]["日期"]).date()
                    if d1_idx is not None else None)

        if label == "ALT" or d0x_idx is None or d1_idx is None:
            n_ma20lt60, r_ma20lt60 = None, None
        else:
            n_ma20lt60, r_ma20lt60 = calc_ma20lt60(df, d1_idx, d0x_idx)

        feature_code = build_feature_code(label, r_ma20lt60)

        results.append({"code": code, "label": label,
                        "n": n, "d0x": d0x_date, "d1": d1_date,
                        "n_ma20lt60": n_ma20lt60,
                        "r_ma20lt60": r_ma20lt60,
                        "feature_code": feature_code})

    # 4. 统计
    counts = {}
    for r in results:
        counts[r["label"]] = counts.get(r["label"], 0) + 1
    print(f"[{TASK_NAME}] 完成 {len(results)} 支")
    for label in ["X", "A", "B", "C", "D", "E", "ALT"]:
        print(f"  {label:<8} {counts.get(label, 0)} 支")

    # 5. 落盘
    out_df = pd.DataFrame(results).rename(columns={
        "label": "Eva_t02", "n": "n_t02",
        "d0x": "d0x_t02", "d1": "d1_t02",
        "n_ma20lt60": "N_ma20lt60",
        "r_ma20lt60": "R_ma20lt60",
        "feature_code": "feature_code",
    })
    write(MANIFEST, out_df)
    print(f"[{TASK_NAME}] 落盘完成")

    # 6. 交下游
    passed = pick_pass(results, "label", p["pass_labels"])
    print(f"[{TASK_NAME}] 进入下一轮 {len(passed)} 支（剔除 {len(results) - len(passed)} 支）")

    return {"shape_class": passed}