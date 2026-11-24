# -*- coding: utf-8 -*-
"""按表格打印 d0 / ma60 阶段结果，替代裸 JSON"""
from infra.contracts.tools.test_runner import run_chain

CODES = ("000002", "603823")


def _pt(p):
    if not p:
        return "-"
    return "%s %3d %8.4f" % (p["date"], p["idx"], p["ma60"])


def main():
    print("%-8s %-4s %-22s %-22s %8s %8s" % ("票", "方向", "h", "l", "间隔", "幅度差"))
    for code in CODES:
        out = {r["slot"]: r["output"] for r in run_chain(
            [{"func": "_anchor_d0"}, {"func": "_anchor_ma60_reversal"}], code)}
        d0 = out.get("anchor.d0") or {}
        rev = out.get("anchor.ma60_reversal") or {}
        h, l = rev.get("ma60_reversal_h"), rev.get("ma60_reversal_l")
        gap = (abs(h["idx"] - l["idx"]) if h and l else None)
        amp = ("%.2f%%" % ((l["ma60"] / h["ma60"] - 1) * 100) if h and l and h["ma60"] else "-")
        print("%-8s %-4s %-22s %-22s %8s %8s" % (
            code, rev.get("ma60_direction", "?"), _pt(h), _pt(l),
            ("%d 天" % gap) if gap is not None else "-", amp))


if __name__ == "__main__":
    main()
