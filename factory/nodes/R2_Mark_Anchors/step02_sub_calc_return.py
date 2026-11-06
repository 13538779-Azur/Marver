# -*- coding: utf-8 -*-
"""verify02_rally_shape.py
职责：V_reversal锚点形态评价 + D0后上涨收益统计
依赖底层：Infra.support.base_calculators.calc_cum_return（复用已有累积涨幅计算）
输入契约：
    d0_idx：必须非空
    d5_idx：允许为None（合法：D0为本股最后交易日，向后无K线）
    main_class：必须等于 "V_reversal"
仅限：PREV_TEST前测模式才执行收益统计；生产模式仅做形态标签
统一输出字段约定：
    cum_return, rally_trade_days, cum_return_daily_avg, has_rally_stat
    rally_peak_idx, rally_peak_date
"""
import pandas as pd
from factory.dag.registry import register_operator, register_outputs
from factory.common.business_mode import CURRENT_MODE, BusinessMode
from factory.nodes.calculators.base_calculators import calc_cum_return


@register_operator("verify_rally_shape")
@register_outputs([
    "rally_shape", "has_rally_shape",
    "rally_peak_idx", "rally_peak_date",
    "cum_return", "rally_trade_days", "cum_return_daily_avg", "has_rally_stat"
])
def verify_rally_shape(context: dict, params: dict) -> dict:
    df = context.get("df")
    features_in = context.get("features", {})
    d0_idx = features_in.get("d0_idx")
    d5_idx = features_in.get("d5_idx")
    main_class = features_in.get("main_class")

    # ---------- 基础数据守卫 ----------
    if df is None or df.empty or d0_idx is None:
        raise ValueError("❌ verify_rally_shape：df为空或d0_idx未就绪")
    if main_class != "V_reversal":
        raise ValueError(f"❌ verify_rally_shape：仅支持V_reversal，main_class={main_class}")

    out_features = {
        "rally_shape": "unknown",
        "has_rally_shape": False,
        "has_rally_stat": False
    }

    # ---------- 前测模式：D0后收益统计，复用底层calc_cum_return函数 ----------
    if CURRENT_MODE == BusinessMode.PREV_TEST:
        df = df.copy()
        df_scope = df.loc[d0_idx + 1:]
        if df_scope.empty:
            print("    d0=end")
            # has_rally_stat 保持 False
            pass
        else:
            rally_peak_idx = df_scope["收盘"].idxmax()
            # 复用已存在的底层计算函数，start=D0，end=区间高点
            cum_return = calc_cum_return(df, start_idx=d0_idx, end_idx=rally_peak_idx)
            rally_trade_days = int(rally_peak_idx - d0_idx)
            # cum_return 为百分数口径，日均值同样保持百分数
            cum_return_daily_avg = round(cum_return / rally_trade_days, 2)

            out_features.update({
                "rally_peak_idx": rally_peak_idx,
                "rally_peak_date": str(df.loc[rally_peak_idx, "日期"].date()),
                "cum_return": cum_return,
                "rally_trade_days": rally_trade_days,
                "cum_return_daily_avg": cum_return_daily_avg,
                "has_rally_stat": True
            })

    # ---------- 主升浪形态判定（TODO逻辑待补） ----------
    # 枚举候选值："consecutive_board","box_oscillation","slow_bull","unknown"
    rally_shape = "unknown"
    out_features["rally_shape"] = rally_shape
    out_features["has_rally_shape"] = rally_shape != "unknown"

    return {"features": out_features}
