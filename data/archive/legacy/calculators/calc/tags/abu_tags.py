# -*- coding: utf-8 -*-
"""
legacy_abu_rules.py —— 特征 A/B/U 判别体系备份 (V1.0)
职责：历史案例挖掘心血，用于量价异动日（D3）的提前识别与反例池构建。
说明：当前主流程 D3 已改为上帝视角次高点(DH1)，此文件作为独立规则库保留，供实盘动态验证或策略衍生使用。
"""
import pandas as pd

# ==========================================
# 一、 参数定义 (对应前端原 S04 的配置)
# ==========================================
ABU_DEFAULT_PARAMS = {
    # 特征 A：单日异动
    "a_chg": 4.5,          # 单日涨幅阈值 (%)
    "a_ratio_lo": 0.8,     # 量比下限
    "a_ratio_hi": 2.0,     # 量比上限
    
    # 特征 B：三日异动
    "b_chg_3d": 7.5,       # 3日累计涨幅 (%)
    "b_ratio_lo": 1.0,     # TA3/TA5 下限
    "b_ratio_hi": 1.5,     # TA3/TA5 上限
    
    # 特征 U：伪特征探针 (D4回写)
    "u_ratio_min": 1.5,    # 量比底线
    "u_chg_min": 2.0,      # 实体涨幅底线 (%)
    "u_days_max": 10,      # 窗口回溯天数上限
}

# ==========================================
# 二、 核心判定函数
# ==========================================
def _check_signal(df, i, p: dict):
    """
    判定第 i 日是否触发 A/B 起涨信号。
    返回："A" / "B" / None
    """
    if i is None or i <= 0 or i >= len(df): 
        return None

    # --- 特征 A：单日异动 ---
    chg = (df.loc[i, 'close'] / df.loc[i-1, 'close'] - 1) * 100
    ratio = df.loc[i, 'turnover_ratio'] / df.loc[i, 'turnover_ma5'] if df.loc[i, 'turnover_ma5'] > 0 else 0
    a_chg = float(p.get("a_chg", 4.5))
    a_lo = float(p.get("a_ratio_lo", 0.8))
    a_hi = float(p.get("a_ratio_hi", 2.0))

    if chg > a_chg and a_lo < ratio < a_hi:
        return "A"

    # --- 特征 B：三日异动 ---
    if i - 3 >= 0:
        chg_3d = (df.loc[i, 'close'] / df.loc[i-3, 'close'] - 1) * 100
        ratio_b = df.loc[i, 'turnover_ma3'] / df.loc[i, 'turnover_ma5'] if df.loc[i, 'turnover_ma5'] > 0 else 0
        b_chg_3d = float(p.get("b_chg_3d", 7.5))
        b_lo = float(p.get("b_ratio_lo", 1.0))
        b_hi = float(p.get("b_ratio_hi", 1.5))

        if chg_3d > b_chg_3d and b_lo < ratio_b < b_hi:
            return "B"

    return None

def _find_d3_by_abu(df, d0x_idx, p: dict):
    """
    正向找 D3 (基于 A/B 规则)。
    从 D0x 次日开始，返回第一个触发的日期。
    返回：(idx, trigger_type, None) / (None, "rule_not_found", None)
    """
    for i in range(d0x_idx + 1, len(df)):
        sig = check_signal(df, i, p)
        if sig:
            return i, sig, None
    return None, "rule_not_found", None

def _scan_false_signals(df, d1_idx, d0x_idx, p: dict):
    """
    反向回测 [D1+1, D0x] 的反例窗口，寻找假突破。
    """
    false_signals = []
    for i in range(d1_idx + 1, d0x_idx + 1):
        # 判断是否具备 D0x 特征 (创新低且防线不破)
        low_i = df.loc[i, 'low']
        prev_low = df.loc[i - 60: i - 1, 'low'].min()
        is_L1 = low_i < prev_low
        
        sig = check_signal(df, i, p)

        if is_L1 or sig:
            days_to_d0x = d0x_idx - i
            drawdown = (df.loc[d0x_idx, 'close'] / df.loc[i, 'close'] - 1) * 100 if df.loc[i, 'close'] > 0 else 0

            jt = "none"
            if is_L1 and sig:
                jt = "coincide"
            elif is_L1:
                jt = "d0x_only"
            elif sig:
                jt = "signal_only"

            false_signals.append({
                "idx": int(i),
                "has_d0x_L1": bool(is_L1),
                "signal": sig,
                "joint_type": jt,
                "days_to_d0x": int(days_to_d0x),
                "drawdown_to_d0x": float(round(drawdown, 2))
            })
    return false_signals

def _check_feature_u(df, d0x_idx, d4_idx, p: dict):
    """
    特征 U：D4 步回溯确认。
    在 [D0x, D4] 区间内，寻找最接近量价齐升的那天。
    """
    u_ratio_min = float(p.get("u_ratio_min", 1.5))
    u_chg_min = float(p.get("u_chg_min", 2.0))
    u_days_max = int(p.get("u_days_max", 10))
    
    start = max(d0x_idx, d4_idx - u_days_max)
    search_df = df.loc[start:d4_idx]
    
    if search_df.empty:
        return False, None
        
    # 寻找同时满足量比底线和实体涨幅底线的日子
    best_idx = None
    best_vol = -1
    
    for idx, row in search_df.iterrows():
        if idx <= 0: continue
        chg = (row['close'] / row['open'] - 1) * 100
        ratio = row['turnover_ratio'] / row['turnover_ma5'] if row['turnover_ma5'] > 0 else 0
        
        if chg >= u_chg_min and ratio >= u_ratio_min:
            if row['high'] == row['close']: # 要求极度强势
                if ratio > best_vol:
                    best_vol = ratio
                    best_idx = idx
                    
    if best_idx is not None:
        return True, best_idx
    return False, None
