# -*- coding: utf-8 -*-
"""Task01 · T01 初选 —— 调度（含 GE 收益评估）

流程：
  1. 判断 T01 段 / GE 段各是否需要跑
  2. T01 段：读 share + 收盘序列 → D_start_t01 → close_D_start_t01
            → mkt_cap → 分类 → Eva_t01 → 写库
  3. GE 段：调 common.calc_ge（suffix=t01）→ 写库
  4. 传下游
"""

from Params_T01 import get_params
from Strategy_T01 import evaluate
from Manifest_T01 import MANIFEST
from strategy.common import (
    calc_ge, get_ge_params, find_lowest_close_day, register,
)

TASK_NAME  = "T01"
TASK_ORDER = 1
TASK_DESC  = "初选+收益评估"

_GE_DEPENDS = ["D_start", "close_D_start", "W_dstart_lo", "W_dstart_hi"]
_GE_OUTPUTS = ["D_end", "close_D_end", "Cum", "GE", "i", "Cum_Dv", "Cum_featurecode", "Cum_feature_class"]


def run(ctx: dict) -> dict:
    from infrastructure.core.loader import query, get_field, params_changed, execute
    from infrastructure.core.output import prepare

    p = get_params("T01")
    ge_p = get_ge_params("GE")
    prepare(MANIFEST)

    cur_snap  = ctx.get("cur_snapshot")
    last_snap = ctx.get("last_snapshot")

    # ── 1. 判断两段是否需要跑 ──
    t01_need = True
    ge_need  = True

    if cur_snap is not None:
        # T01 参数是否变
        if not params_changed("T01", last_snap, cur_snap):
            n = query("SELECT COUNT(*) FROM `User_base` WHERE Eva_t01 IS NULL")[0][0]
            if n == 0:
                t01_need = False

        # GE hash 是否变（含 eva_* + W_dstart_*）
        last_ge = (last_snap or {}).get("任务hash", {}).get("T01", {}).get("ge_hash")
        cur_ge  = cur_snap.get("任务hash", {}).get("T01", {}).get("ge_hash")
        if last_ge is not None and last_ge == cur_ge:
            n = query("SELECT COUNT(*) FROM `User_base` WHERE GE_t01 IS NULL")[0][0]
            if n == 0:
                ge_need = False

    if not t01_need and not ge_need:
        print(f"[{TASK_NAME}] 都跳过")
        passed = query("SELECT code FROM `User_base`", as_df=True).to_dict("records")
        return {"_skipped": True, "base_pick": passed}

    # ── 2. 读基础数据 ──
    codes = query("SELECT code FROM `User_base`", as_df=True)["code"].tolist()
    print(f"[{TASK_NAME}] 待跑 {len(codes)} 支")
    if not codes:
        return {"base_pick": []}

    # share：User_base 有就用，缺的回概要查并写回
    share_df = query("SELECT code, share FROM `User_base` WHERE share IS NOT NULL", as_df=True)
    shares = dict(zip(share_df["code"], share_df["share"].astype(float))) if len(share_df) > 0 else {}

    missing = [c for c in codes if c not in shares]
    if missing:
        ph = ",".join(["%s"] * len(missing))
        rows = query(f"SELECT pcode, 总股本/1000000 AS share FROM `概要` WHERE pcode IN ({ph})", missing)
        new_shares = {r[0]: float(r[1]) if r[1] is not None else None for r in rows}
        new_rows = [(v, k) for k, v in new_shares.items() if v is not None]
        if new_rows:
            execute("UPDATE `User_base` SET share=%s WHERE code=%s", new_rows, many=True)
        shares.update(new_shares)

    # 收盘序列
    print(f"[{TASK_NAME}] 取收盘序列 ...")
    df_all = get_field(ctx, ["收盘", "最高"], codes=codes, start=ctx["time_range"]["start"])
    grouped = {code: g.reset_index(drop=True)
               for code, g in df_all.groupby("code", sort=False)}

    # ── 3. T01 段 ──
    if t01_need:
        print(f"[{TASK_NAME}] T01 分类 ...")
        t01_rows = []
        for code in codes:
            df = grouped.get(code)
            share = shares.get(code)
            if df is None or len(df) == 0 or share is None or share <= 0:
                t01_rows.append(("XS", None, None, None, code))
                continue
            d_start, close_d_start = find_lowest_close_day(
                df, p["w_dstart_lo"], p["w_dstart_hi"])
            if d_start is None or close_d_start is None:
                t01_rows.append(("XS", None, None, None, code))
                continue
            mkt_cap = round(share * close_d_start, 2)
            eva = evaluate({"share": share,
                            "close_D_start_t01": close_d_start,
                            "mkt_cap": mkt_cap}, p)
            t01_rows.append((eva, d_start, close_d_start, mkt_cap, code))

        execute("UPDATE `User_base` SET Eva_t01=%s, D_start_t01=%s, "
                "close_D_start_t01=%s, mkt_cap=%s WHERE code=%s",
                t01_rows, many=True)

        counts = {}
        for r in t01_rows:
            counts[r[0]] = counts.get(r[0], 0) + 1
        print(f"[{TASK_NAME}] T01 完成 {len(t01_rows)} 支")
        for lb in ["XS", "Sat", "S_R", "M", "L", "XL"]:
            print(f"  {lb:<6} {counts.get(lb, 0)} 支")

    # ── 4. GE 段 ──
    if ge_need:
        print(f"[{TASK_NAME}] 调 GE ...")
        register("t01", _GE_DEPENDS, _GE_OUTPUTS)

        meta_df = query(
            "SELECT code, D_start_t01 FROM `User_base` WHERE D_start_t01 IS NOT NULL",
            as_df=True)
        meta = dict(zip(meta_df["code"], meta_df["D_start_t01"]))

        ge_rows = []
        for code in codes:
            df = grouped.get(code)
            d_start = meta.get(code)
            if df is None or d_start is None:
                continue
            r = calc_ge(df, ge_p,
                        w_range_lo=p["w_dstart_lo"], w_range_hi=None,
                        d_start=d_start)
            if r.get("D_end") is None:
                continue
            ge_rows.append((r["D_end"], r["close_D_end"], r["Cum"],
                            r["GE"], r["i"], r["Cum_Dv"],
                            r["Cum_featurecode"], r["Cum_feature_class"], code))

        if ge_rows:
            execute("UPDATE `User_base` SET D_end_t01=%s, close_D_end_t01=%s, "
                    "Cum_t01=%s, GE_t01=%s, i_t01=%s, "
                    "Cum_Dv_t01=%s, Cum_featurecode_t01=%s, "
                    "Cum_feature_class_t01=%s WHERE code=%s",
                    ge_rows, many=True)
        print(f"[{TASK_NAME}] GE 完成 {len(ge_rows)} 支")

    # ── 5. 传下游 ──
    passed = query("SELECT code FROM `User_base`", as_df=True).to_dict("records")
    print(f"[{TASK_NAME}] 进入下一轮 {len(passed)} 支")
    return {"base_pick": passed}