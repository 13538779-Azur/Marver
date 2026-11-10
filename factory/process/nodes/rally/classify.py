# -*- coding: utf-8 -*-
"""classify.py —— 找最长连续强涨段，判 1 浪 / 2 浪"""


def classify_rally(df, d0_idx, t_idx, daily_avg, p):
    """返回 {"wave", "max_dd", "strong_days"}

    wave:       1 / 2 / 0（无连续强涨段）
    max_dd:     最强连续段内的最大回撤（%）
    strong_days: 最长连续强涨段天数

    判定：段内 max_dd >= p["rally_mdd_1lang"] → 1 浪，否则 2 浪
    """
    seg = df.loc[d0_idx + 1 : t_idx]
    daily_ret = (seg["close"] / seg["close"].shift(1) - 1) * 100
    strong = daily_ret > daily_avg

    # 找最长连续 True
    best_len, best_s, best_e = 0, None, None
    cur_s = None
    for i, flag in enumerate(strong):
        if flag and cur_s is None:
            cur_s = i
        elif not flag and cur_s is not None:
            if i - cur_s > best_len:
                best_len, best_s, best_e = i - cur_s, cur_s, i - 1
            cur_s = None
    if cur_s is not None and len(strong) - cur_s > best_len:
        best_len, best_s, best_e = len(strong) - cur_s, cur_s, len(strong) - 1

    if best_s is None:
        return {"wave": 0, "max_dd": 0.0, "strong_days": 0}

    window = seg.iloc[best_s : best_e + 1]["close"]
    rolling_max = window.cummax()
    max_dd = float((window / rolling_max - 1).min() * 100)

    # TODO: 阈值待定，暂用 -10.0
    mdd_1lang = p.get("rally_mdd_1lang", -10.0)
    wave = 1 if max_dd >= mdd_1lang else 2
    return {"wave": wave, "max_dd": round(max_dd, 2), "strong_days": best_len}