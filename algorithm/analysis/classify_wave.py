# -*- coding: utf-8 -*-
"""classify_wave.py —— 浪型判定（纯函数）

从 operators/rally/classify.py 抽出，对外形态改为纯函数：
  入参 df + 两个位置（d0 之后的一根到 t 根）+ 日均阈值 + 1 浪回撤阈值
  出参 wave / max_dd / strong_days

与旧版的差别：
  1 用位置切片（iloc），不再依赖 df 的索引恰好是整数
  2 日均涨幅与 1 浪阈值作为显式入参，不从 params 字典里猜键名
  3 最长连续段的收尾用哨兵判断，去掉重复的尾部分支

role: 浪型判定：按位置切片判 wave，并算出 max_dd、strong_days
not_do: 不取数（df 由调用方传入）、不读 params 字典、不产出文案
surface: _classify_wave(df, d0_pos, t_pos, daily_avg, mdd_1lang=-10.0) -> {"wave", "max_dd", "strong_days"}
debt: 注释自述“从 operators/rally/classify.py 抽出”，两处是否并存未核
"""
import pandas as pd


def _classify_wave(df, d0_pos: int, t_pos: int, daily_avg: float, mdd_1lang: float = -10.0) -> dict:
    """段内最长连续强涨段 → 1 浪（回撤够大）或 2 浪；无强涨段返回 wave=0。"""
    seg = df.iloc[d0_pos + 1: t_pos + 1]
    if seg.empty:
        return {"wave": 0, "max_dd": 0.0, "strong_days": 0}

    daily_ret = (seg["close"] / seg["close"].shift(1) - 1) * 100
    strong = (daily_ret > daily_avg).fillna(False).tolist()

    # 最长连续 True（末尾补一个 False 当哨兵，省掉单独的收尾分支）
    best_len, best_s, best_e, cur_s = 0, None, None, None
    for i, flag in enumerate(strong + [False]):
        if flag:
            if cur_s is None:
                cur_s = i
        elif cur_s is not None:
            if i - cur_s > best_len:
                best_len, best_s, best_e = i - cur_s, cur_s, i - 1
            cur_s = None

    if best_s is None:
        return {"wave": 0, "max_dd": 0.0, "strong_days": 0}

    window = seg["close"].iloc[best_s: best_e + 1]
    max_dd = float((window / window.cummax() - 1).min() * 100)

    return {
        "wave": 1 if max_dd >= mdd_1lang else 2,
        "max_dd": round(max_dd, 2),
        "strong_days": best_len,
    }


_classify_wave.__contract__ = {
    "display_name": "浪型判定",
    "slot": "",
    "params": {
        "daily_avg": {"type": "number", "default": None, "desc": "强涨日均阈值（%）"},
        "mdd_1lang": {"type": "number", "default": -10.0, "desc": "1 浪回撤阈值（%）"},
    },
    "emit": ["wave", "max_dd", "strong_days"],
    "depend_on": [],
    "rules": [
        "段 = d0 之后一根到 t 根（含两端）",
        "最长连续强涨段内部回撤 >= mdd_1lang 判 1 浪，否则 2 浪",
        "无强涨段返回 wave=0、max_dd=0、strong_days=0",
    ],
}
