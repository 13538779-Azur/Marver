# -*- coding: utf-8 -*-
"""round4_verify_swing.py —— 波段异动与防伪校验"""

def verify_d0x(df, d0x_idx, lookback=60):
    """初验（唯一阻断）：D0x 候选最低价是否 < 前 lookback 天最低价

    相等最低价取更早者：调用方在选 D0x 候选时处理，此处只判定。
    返回 _A 后缀字段（算法结果）。
    """
    if d0x_idx is None or d0x_idx < lookback:
        return {"status_A": "failed", "reason_A": "回看窗口不足", "lookback_A": lookback}

    d0x_low = df.loc[d0x_idx, '最低']
    prev_low = df.loc[d0x_idx - lookback: d0x_idx - 1, '最低'].min()

    if d0x_low < prev_low:
        return {"status_A": "passed", "reason_A": "创新低", "lookback_A": lookback}
    return {"status_A": "failed", "reason_A": "未创新低", "lookback_A": lookback}

def record_d0x_defense(df, d0x_idx, d0x_low, window=6):
    """D0x 防线观察（只记录，不阻断）。归精验 16-2b。

    从 D0x+1 起逐日观察，直到跌破或数据末端。
    返回首次破位天数（1~n），未破为 None。
    """
    n = len(df)
    for k in range(1, window + 1):
        idx = d0x_idx + k
        if idx >= n:
            return {"defense_A": "held", "break_day_A": None}
        if df.loc[idx, '最低'] < d0x_low:
            return {"defense_A": "broken", "break_day_A": k}
    return {"defense_A": "held", "break_day_A": None}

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


# --- 从备份恢复的特征判定函数 ---
