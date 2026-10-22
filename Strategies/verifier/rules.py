# -*- coding: utf-8 -*-
"""evaluator/verify.py —— 局部形态评价 (单边下跌专属)"""

def verify_d0x(df, d0x_idx, d0x_low, x_days=5):
    """防伪校验：D0x 后 N 天是否跌破前低"""
    window_end = min(d0x_idx + x_days, len(df) - 1)
    if df.loc[d0x_idx:window_end, '最低'].min() < d0x_low:
        return {"status": "failed", "reason": "D0x被后续跌破，疑似假底"}
    return {"status": "passed", "reason": "防线守住"}

def verify_d3(df, d0x_idx, d3_idx, d0x_low):
    """防伪校验：D3 期间是否跌破 D0x 前低"""
    if df.loc[d0x_idx:d3_idx, '最低'].min() < d0x_low:
        return {"status": "failed", "reason": "D3期间跌破D0x"}
    return {"status": "passed", "reason": "D3防线未破"}


def verify_rally_threshold(gain: float, p: dict) -> bool:
    """验证该段涨幅是否满足主升浪的最低门槛"""
    min_gain = float(p.get("rally_min_cum_gain", 25.0))
    if gain is not None and gain >= min_gain:
        return True
    return False
