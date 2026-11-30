# -*- coding: utf-8 -*-
"""compare_d0.py —— D0 双口径审查：对比实盘与 Qlib 视角，输出基础审查事实"""
def _compare_d0(context, params):
    live_idx = context.get("d0_idx")
    qlib_idx = context.get("d0_qlib_idx")
    live_close = context.get("d0_close")
    qlib_close = context.get("d0_qlib_close")

    # ==================== 1. 数据缺失守卫 ====================
    if live_idx is None and qlib_idx is None:
        return {"d0_audit_status": "no_data", "d0_final_idx": None}
    if live_idx is None:
        # 实盘没算出，回测有 → 走回测
        return {
            "d0_audit_status": "live_missing",
            "d0_final_idx": qlib_idx,
            "d0_diff_days": None,
            "d0_is_new_low": False,
            "d0_phase_recalc_required": False,
        }
    if qlib_idx is None:
        # 回测没算出，实盘有 → 走实盘（数据不足，无法审查）
        return {
            "d0_audit_status": "qlib_missing",
            "d0_final_idx": live_idx,
            "d0_diff_days": None,
            "d0_is_new_low": False,
            "d0_phase_recalc_required": False,
        }

    # ==================== 2. 核心比对 ====================
    diff_days = int(abs(live_idx - qlib_idx))
    threshold_days = params.get("diff_threshold_days", 5)

    is_new_low = (
        live_close is not None
        and qlib_close is not None
        and live_close < qlib_close
    )

    # ==================== 3. 审查判定 ====================
    if diff_days <= threshold_days:
        status = "stable"
        final_idx = live_idx
        phase_recalc = False
    elif is_new_low:
        status = "new_low_break"   # 实盘创了新低 → 原结构被击穿
        final_idx = live_idx
        phase_recalc = True
    else:
        status = "window_noise"    # 只是近期噪音，原 D0 更可靠
        final_idx = qlib_idx
        phase_recalc = False

    return {
        "d0_audit_status": status,
        "d0_final_idx": final_idx,
        "d0_diff_days": diff_days,
        "d0_is_new_low": bool(is_new_low),
        "d0_phase_recalc_required": phase_recalc,
    }


_compare_d0.__contract__ = {
    "display_name": "D0双口径审查",
    "slot": "anchor.d0_audit",
    "status": "draft",
    "guard": "empty",
    "params": {
        "diff_threshold_days": "视为“基本一致”的最大天数差（默认5天）"
    },
    "emit": [
        "d0_audit_status",
        "d0_final_idx",
        "d0_diff_days",
        "d0_is_new_low",
        "d0_phase_recalc_required",
    ],
    "depend_on": ["_anchor_d0", "_anchor_d0_qlib"],
    "rules": [
        "diff_days <= threshold：判定 stable，下游用实盘坐标",
        "diff_days > threshold 且 live_close 更低：判定 new_low_break，下游用实盘坐标，且必须重算阶段",
        "diff_days > threshold 但 live 未创新低：判定 window_noise，下游用 qlib 坐标，阶段无需重算",
        "仅输出审查事实，不修改上游原坐标",
    ],
}