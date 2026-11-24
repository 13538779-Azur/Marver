# -*- coding: utf-8 -*-
"""按步骤打印 ma60 阶段判定过程（A/B 逐个出，不只看结果）"""
import sys
import pandas as pd

from infra.contracts.tools.test_runner import fetch_df, load_params, run_chain
from algorithm.operators.anchors.find_ma60_ab import _anchor_ma60_ab, ma60_value, ma60_col_of
from algorithm.operators.anchors.find_ma60_down import _anchor_ma60_down
from algorithm.operators.anchors.find_ma60_up import _anchor_ma60_up

CODES = sys.argv[1:] or ["000002", "603823"]


def _d(df, idx, col):
    return "%s(%d) %.4f" % (pd.to_datetime(df.loc[idx, 'date']).date(), idx, float(df.loc[idx, col]))


def trace(code):
    df = fetch_df(code).reset_index(drop=True)
    col = ma60_col_of(df)
    params = load_params("find_ma60_ab")

    d0_out = run_chain([{"func": "_anchor_d0"}], code)[0]["output"]
    d0_idx = d0_out["d0_idx"]

    print("=== %s ===" % code)
    print("d0      : %s   （距末端 %d 根）" % (_d(df, d0_idx, col), d0_out["d0_dist_end"]))

    ab = _anchor_ma60_ab({"df": df, "d0_idx": d0_idx}, params)["ma60_ab"]
    print("S1 A    : %s" % _d(df, ab["a_idx"], col))
    print("S1 C    : %s" % _d(df, d0_idx, col))
    print("S1 方向 : A %s C → %s" % (">" if ab["direction"] == "down" else "<", ab["direction"]))
    print()

    if ab["direction"] == "down":
        r = _anchor_ma60_down({"df": df, "ma60_ab": ab}, params)["ma60_down"]
        _report_branch(df, col, ab, r, "分支1", "reversal_h")
        print("交付    : h = %s，l = 空" % _d(df, r["reversal_h"]["idx"], col))
        return

    up = _anchor_ma60_up({"df": df, "ma60_ab": ab}, params)["ma60_up"]
    _report_branch(df, col, ab, up, "分支2", "reversal_l")
    l_idx = up["reversal_l"]["idx"]
    print("交付①   : l = %s" % _d(df, l_idx, col))

    ab2 = _anchor_ma60_ab({"df": df, "d0_idx": d0_idx,
                           "c_val_override": up["reversal_l"]["ma60"]}, params)["ma60_ab"]
    print()
    print("2.3     : C 换成 l 的 ma60 %.4f，窗口仍是 d0 的 [%d, %d]" % (
        up["reversal_l"]["ma60"], ab2["a_idx"], d0_idx))
    print("2.3 A   : %s" % _d(df, ab2["a_idx"], col))
    print("2.3 方向: A %s C → %s" % (">" if ab2["direction"] == "down" else "<", ab2["direction"]))

    down2 = _anchor_ma60_down({"df": df, "ma60_ab": ab2}, params)["ma60_down"]
    _report_branch(df, col, ab2, down2, "分支1", "reversal_h")
    print("交付②   : h = %s" % _d(df, down2["reversal_h"]["idx"], col))


def _report_branch(df, col, ab, r, name, key):
    b_val = float(df.loc[r["b_idx"], col])
    if r["via"] == "b":
        print("%s B   : %s  %.4f %s A(%.4f) → B 即拐点" % (
            name, _d(df, r["b_idx"], col), b_val,
            ">" if ab["direction"] == "down" else "<", ab["a_val"]))
    else:
        print("%s B   : %s  %.4f 未越过 A(%.4f) → 单边，自 A 向左回溯" % (
            name, _d(df, r["b_idx"], col), b_val, ab["a_val"]))
    print("%s 停点: %s  （via=%s）" % (name, _d(df, r[key]["idx"], col), r["via"]))


for c in CODES:
    trace(c)
    print()
