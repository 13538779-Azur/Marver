# -*- coding: utf-8 -*-
"""Task3 · T3 D0前分析 —— 调度"""

import pandas as pd

from strategy.Task03_StageDivide.Params_T03 import get_params
from strategy.Task02_ShapeClass.Params_T02 import get_params as get_t02_params
from strategy.Task03_StageDivide.Strategy_T03 import divide_stages
from strategy.Task03_StageDivide.find_d2_AR01 import pick_ta_n, find_d2
from strategy.Task03_StageDivide.Manifest_T03 import MANIFEST

TASK_NAME  = "T03"
TASK_ORDER = 3
TASK_DESC  = "D0前分析"


def run(ctx: dict) -> dict:
    from infrastructure.core.loader import get_field, query, params_changed
    from infrastructure.core.output import prepare, write

    p = get_params()
    prepare(MANIFEST)

    # ── 跳过判断 ──
    cur_snap  = ctx.get("cur_snapshot")
    last_snap = ctx.get("last_snapshot")
    upstream_ran = "T02" in ctx.get("ran_tasks", set())
    if (cur_snap is not None
            and not params_changed(TASK_NAME, last_snap, cur_snap)
            and not upstream_ran):
        n_null = query(
            "SELECT COUNT(*) FROM `User_base` "
            "WHERE Eva_t02 IS NOT NULL AND Eva_t02 != %s AND D2 IS NULL",
            ("ALT",),
        )[0][0]
        if n_null == 0:
            print(f"[{TASK_NAME}] 参数未变、输出已有，跳过")
            passed = query(
                "SELECT code FROM `User_base` "
                "WHERE D2 IS NOT NULL",
                as_df=True,
            ).to_dict("records")
            return {"_skipped": True, "stage_divide": passed}

    # 1. 从 ctx 取 T2 名单
    shape = ctx.get("shape_class")
    if not shape:
        t02_pass = get_t02_params()["pass_labels"]
        ph = ",".join(["%s"] * len(t02_pass))
        shape = query(
            f"SELECT code, d0x_t02 AS d0x, d1_t02 AS d1, n_t02 AS n "
            f"FROM `User_base` "
            f"WHERE d0x_t02 IS NOT NULL AND Eva_t02 IN ({ph})",
            tuple(t02_pass), as_df=True,
        ).to_dict("records")
    print(f"[{TASK_NAME}] 待跑 {len(shape)} 支")

    if not shape:
        return {"stage_divide": []}

    codes = [r["code"] for r in shape]

    # 2. 四级缓存取数：换手率TR
    print(f"[{TASK_NAME}] 取数（换手率TR）...")
    df_all = get_field(
        ctx, ["换手率TR"],
        codes=codes,
        start=ctx["time_range"]["start"],
    )
    print(f"[{TASK_NAME}] {len(df_all)} 行，分组 ...")
    grouped = {code: g.reset_index(drop=True).copy()
               for code, g in df_all.groupby("code", sort=False)}

    # 3. 逐股
    results = []
    for r in shape:
        code  = r["code"]
        d0x   = r.get("d0x")
        d1    = r.get("d1")
        t2_n  = r.get("n")
        df    = grouped.get(code)

        base = {"code": code, "taN": None, "d2": None,
                "pd0": None, "pd1": None, "pd2": None, "pd3": None,
                "d0x": d0x, "d1": d1, "t2_n": t2_n}

        if df is None or len(df) == 0 or d0x is None or d1 is None:
            results.append(base)
            continue

        d = df.copy()
        d["换手率"] = d["换手率TR"]

        m_d1  = d["日期"] == d1
        m_d0x = d["日期"] == d0x
        if not m_d1.any() or not m_d0x.any():
            results.append(base)
            continue

        d1_idx  = int(d.index[m_d1][0])
        d0x_idx = int(d.index[m_d0x][0])

        n = pick_ta_n(t2_n, p)
        if n is None:
            results.append(base)
            continue

        d2_idx = find_d2(d, d1_idx, d0x_idx, n)
        if d2_idx is None:
            base["taN"] = n
            results.append(base)
            continue

        d2_date = d.loc[d2_idx, "日期"]
        seg = divide_stages(d1_idx, d2_idx, d0x_idx, n)
        base.update({
            "taN": n,
            "d2":  d2_date,
            "pd0": seg["pd0"],
            "pd1": seg["pd1"],
            "pd2": seg["pd2"],
            "pd3": seg["pd3"],
        })
        results.append(base)

    # 4. 统计
    print(f"[{TASK_NAME}] 完成 {len(results)} 支")
    with_d2 = [r for r in results if r["d2"] is not None]
    print(f"[{TASK_NAME}] 有 D2 {len(with_d2)} 支")

    # 5. 落盘
    out_df = pd.DataFrame(results).rename(columns={
        "taN": "TAn", "d2": "D2",
        "pd0": "PD0", "pd1": "PD1",
        "pd2": "PD2", "pd3": "PD3",
    })
    write(MANIFEST, out_df)
    print(f"[{TASK_NAME}] 落盘完成")

    # 6. 交下游
    print(f"[{TASK_NAME}] 进入下一轮 {len(with_d2)} 支")

    return {"stage_divide": with_d2}