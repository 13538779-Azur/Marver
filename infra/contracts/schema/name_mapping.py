# -*- coding: utf-8 -*-
"""
name_mapping.py —— 字段中文名（常量数据层）

role: 字段英文名到中文显示名的唯一常量表（纯数据）
not_do: 不放规则、不做校验、不读任何模块（naming.py 只能单向读这里）
surface: FIELDS；label(name)；missing(names)
debt: 查不到时返回 None 由调用方兜底，缺一套"字段是否有中文名"的完整性校验
"""
from __future__ import annotations

FIELDS = {
    # ── d0 锚点 ─────────────────────────────
    "d0_idx": "D0 序号",
    "d0_date": "D0 日期",
    "d0_close": "D0 收盘价",
    "d0_ma60": "D0 处 MA60",
    "d0_end_count": "D0 距窗尾根数",
    "d0_stats": "D0 分箱档",

    # ── 基本面 ──────────────────────────────
    "share_cap": "流通股本",
    "mkt_cap": "总市值",
    "share_cap_zone": "股本档位",
    "low_price_zone": "低价档位",
    "mkt_cap_zone": "市值档位",
    "zone": "档位",

    # ── 指标 ────────────────────────────────
    "ma": "均线",
    "ma5": "MA5",
    "ma10": "MA10",
    "ma20": "MA20",
    "ma40": "MA40",
    "ma60": "MA60",
    "turnover_ratio": "换手率",
    "turnover_ma": "换手率均线",
    "turnover_ma3": "换手率 MA3",
    "turnover_ma5": "换手率 MA5",
    "turnover_vs_dod": "换手率较前日",
    "turnover_vs_ma5": "换手率较 MA5",
    "typical_price": "均价",
    "amplitude": "振幅",
    "daily_return": "日涨幅",
    "cum_return": "累计涨幅",
    "run_days": "运行天数",
    "avg_daily_return": "日均涨幅",

    # ── K 线 ────────────────────────────────
    "gap": "跳空",
    "upper_shadow": "上影线",
    "upper_shadow_ratio": "上影线占比",
    "lower_shadow": "下影线",
    "lower_shadow_ratio": "下影线占比",
    "body_change": "实体涨跌",
    "body_change_ratio": "实体占比",

    # ── 分箱 ────────────────────────────────
    "bin_start": "分箱起点",
    "bin_end": "分箱终点",
}


def label(name: str):
    """字段中文名；查不到返回 None，由调用方决定如何退化。"""
    return FIELDS.get(name)


def missing(names):
    """一批字段里没有中文名的那些，用于整理台账时收口。"""
    return [n for n in names if n not in FIELDS]
