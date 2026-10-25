# -*- coding: utf-8 -*-
"""indicators/core.py —— 局部纯算法 (单边下跌专属)"""
import pandas as pd
import numpy as np

def find_d0x(df_scope):
    return df_scope['最低'].idxmin()

def find_d1(df, d0x_idx):
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                return i
    return None

def find_d2(df, d1_idx, d0x_idx, drop_days, p):
    if d1_idx is None or d0x_idx is None or d1_idx > d0x_idx:
        return None
    seg_A = int(p.get("d2_rule_A_seg_H", 30))
    step_A = int(p.get("d2_rule_A_step_H", 5))
    n_min_A = int(p.get("d2_rule_A_n_min_H", 10))
    n_max_A = int(p.get("d2_rule_A_n_max_H", 30))
    seg_B = int(p.get("d2_rule_B_seg_H", 15))
    step_B = int(p.get("d2_rule_B_step_H", 3))
    n_min_B = int(p.get("d2_rule_B_n_min_H", 9))
    n_max_B = int(p.get("d2_rule_B_n_max_H", 33))

    def get_n_back(seg, step, n_min, n_max):
        if seg <= 0: return n_min
        blocks = drop_days // seg
        n = n_min + step * blocks
        return min(max(n, n_min), n_max)

    n_back_A = get_n_back(seg_A, step_A, n_min_A, n_max_A)
    n_back_B = get_n_back(seg_B, step_B, n_min_B, n_max_B)

    def find_min_idx(n):
        if '换手率TR' not in df.columns: return None
        ta_n = df['换手率TR'].rolling(n).mean()
        seg = ta_n.loc[d1_idx:d0x_idx].dropna()
        if seg.empty: return None
        return seg.idxmin()

    d2_idx_A = find_min_idx(n_back_A)
    if d2_idx_A is None: return None
    d2_idx_B = find_min_idx(n_back_B)
    d2_offset = abs(d2_idx_A - d2_idx_B) if d2_idx_B is not None else None
    pd3_length = int(d0x_idx - d2_idx_A)

    return {
        "D2_idx": d2_idx_A, "pd2_length": n_back_A, "n_used": n_back_A,
        "pd3_length": pd3_length, "D2_offset": d2_offset
    }

def is_d0x_feature(df, i, p):
    lookback = int(p.get("n_back_low_H", 60))
    window = int(p.get("defense_window_H", 5))
    if i is None or i < lookback: return {"is_L1": False, "is_L2": False}
    low_i = df.loc[i, '最低']
    prev_low = df.loc[i - lookback: i - 1, '最低'].min()
    is_L1 = low_i < prev_low
    if not is_L1: return {"is_L1": False, "is_L2": False}
    end_idx = min(i + window, len(df) - 1)
    if end_idx <= i: is_L2 = False
    else: is_L2 = df.loc[i + 1: end_idx, '最低'].min() >= low_i
    return {"is_L1": is_L1, "is_L2": is_L2}

def check_signal(df, i, p):
    if i is None or i <= 0 or i >= len(df): return None
    
    # A规则：严格读取基础评价生成的字典档位
    pz = df.loc[i, 'p_zone']
    vz = df.loc[i, 'v_dod_zone']
    
    p_order = ["p_limit_down", "p_big_down", "p_mid_down", "p_small_down", "p_flat", "p_small_up", "p_mid_up", "p_big_up", "p_limit_up"]
    v_order = ["v_dod_extreme_shrink", "v_dod_mild_shrink", "v_dod_small_shrink", "v_dod_flat", "v_dod_small_surge", "v_dod_mild_surge", "v_dod_big_surge", "v_dod_huge_surge"]
    
    a_p = p.get("a_p_trigger", "p_big_up")
    a_v = p.get("a_v_trigger", "v_dod_mild_surge")
    
    if pz in p_order and a_p in p_order and vz in v_order and a_v in v_order:
        if p_order.index(pz) >= p_order.index(a_p) and v_order.index(vz) >= v_order.index(a_v):
            return "A"
            
    # B规则（暂时保留原有的数值计算）
    if i - 3 >= 0:
        chg_3d = (df.loc[i, '收盘'] / df.loc[i-3, '收盘'] - 1) * 100
        ratio_b = df.loc[i, 'TA3'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
        b_chg_3d = float(p.get("b_chg_3d", 7.5))
        b_lo = float(p.get("b_ratio_lo", 1.0))
        b_hi = float(p.get("b_ratio_hi", 1.5))
        if chg_3d > b_chg_3d and b_lo < ratio_b < b_hi: return "B"
        
    return None

def scan_false_signals(df, d1_idx, d0x_idx, p):
    false_signals = []
    for i in range(d1_idx + 1, d0x_idx + 1):
        d0x_feat = is_d0x_feature(df, i, p)
        sig = check_signal(df, i, p)
        if d0x_feat["is_L1"] or sig:
            days_to_d0x = d0x_idx - i
            drawdown = (df.loc[d0x_idx, '收盘'] / df.loc[i, '收盘'] - 1) * 100 if df.loc[i, '收盘'] > 0 else 0
            jt = "none"
            if d0x_feat["is_L2"] and sig: jt = "coincide"
            elif d0x_feat["is_L2"]: jt = "d0x_only"
            elif sig: jt = "signal_only"
            false_signals.append({
                "idx": int(i), "has_d0x_L1": bool(d0x_feat["is_L1"]), "has_d0x_L2": bool(d0x_feat["is_L2"]),
                "signal": sig, "joint_type": jt, "days_to_d0x": int(days_to_d0x), "drawdown_to_d0x": float(round(drawdown, 2))
            })
    return false_signals

def find_d3_as_dh1(df, d0x_idx, t_idx, p):
    """
    上帝视角：D3 定义为 [D0x, T] 区间的次高价日。
    先找区间最高点（通常是 T 之前），再找最高点之前的次高点。
    """
    if d0x_idx is None or t_idx is None or d0x_idx >= t_idx:
        return None, "rule_not_found", None
        
    # 限制在 [D0x, T] 之间
    search_df = df.loc[d0x_idx:t_idx]
    if search_df.empty:
        return None, "rule_not_found", None
        
    # 找区间最高点
    max_high = search_df['最高'].max()
    max_idx = search_df['最高'].idxmax()
    
    # 寻找次高点的逻辑：排除掉最高点之后，在最高点之前（或整个区间）找次高
    # 通常次高点在最高点之前
    pre_max_df = df.loc[d0x_idx:max_idx - 1] if max_idx > d0x_idx else pd.DataFrame()
    
    if not pre_max_df.empty:
        second_max_idx = pre_max_df['最高'].idxmax()
    else:
        # 如果最高点就在 D0x，就没有次高了，或者直接取最高点之后的最高点
        post_max_df = df.loc[max_idx + 1:t_idx]
        if not post_max_df.empty:
            second_max_idx = post_max_df['最高'].idxmax()
        else:
            return None, "rule_not_found", None

    d3_days = second_max_idx - d0x_idx
    return second_max_idx, "DH1", d3_days

def calc_phase_stats(df, start_i, end_i):
    if start_i > end_i: return {"len":0, "mean":0, "var":0}
    sub = df.loc[start_i:end_i]
    return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}

def find_all_rallies(df: pd.DataFrame, p: dict) -> list:
    rallies = []
    limit_up_ratio = float(p.get("limit_up_ratio_H", 9.8))
    start_idx = 0
    loop_count = 0
    while start_idx < len(df) - 2:
        loop_count += 1
        if loop_count > 500: break
        t_idx = None
        for i in range(start_idx, len(df)):
            if i == 0: continue
            chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
            is_limit_up = (chg >= limit_up_ratio) and (df.loc[i, '收盘'] == df.loc[i, '最高'])
            if is_limit_up:
                t_idx = i
                break
        if t_idx is None: break
        max_close = df.loc[t_idx, '收盘']
        max_idx = t_idx
        prev_close = df.loc[t_idx, '收盘']
        end_idx = None
        for j in range(t_idx + 1, len(df)):
            curr_close = df.loc[j, '收盘']
            if curr_close > max_close:
                max_close = curr_close
                max_idx = j
            cond_a = (curr_close / max_close - 1) * 100 <= -5.0
            cond_b = (curr_close < max_close) and (prev_close < max_close)
            if cond_a or cond_b:
                end_idx = j
                break
            prev_close = curr_close
        buy_idx = t_idx - 1
        buy_close = df.loc[buy_idx, '收盘']
        top_close = max_close
        gain = (top_close / buy_close - 1) * 100
        days = max_idx - buy_idx + 1
        daily_avg = ((top_close / buy_close) ** (1 / days) - 1) * 100 if days > 1 else gain
        rallies.append({
            "t_date": str(df.loc[t_idx, '日期'].date()) if hasattr(df.loc[t_idx, '日期'], 'date') else str(df.loc[t_idx, '日期']),
            "buy_date": str(df.loc[buy_idx, '日期'].date()) if hasattr(df.loc[buy_idx, '日期'], 'date') else str(df.loc[buy_idx, '日期']),
            "top_date": str(df.loc[max_idx, '日期'].date()) if hasattr(df.loc[max_idx, '日期'], 'date') else str(df.loc[max_idx, '日期']),
            "gain": round(gain, 2), "days": days, "daily_avg": round(daily_avg, 2),
            "t_idx": t_idx, "buy_idx": buy_idx, "top_idx": max_idx
        })
        if end_idx is not None: start_idx = end_idx + 1
        else: break
    return rallies

def calc_cumulative_return(df: pd.DataFrame, start_idx: int, end_idx: int) -> float:
    if start_idx is None or end_idx is None or start_idx >= len(df) or end_idx >= len(df): return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    if start_close == 0: return None
    return round((end_close / start_close - 1) * 100, 2)

def calc_daily_probes(df, p):
    if '收盘' not in df.columns or len(df) < 2: return df

    prev_close = df['收盘'].shift(1)
    df['p_change'] = ((df['收盘'] / prev_close - 1) * 100).round(2)
    df['high_change'] = ((df['最高'] / prev_close - 1) * 100).round(2)
    df['low_change'] = ((df['最低'] / prev_close - 1) * 100).round(2)
    df['gap'] = ((df['开盘'] / prev_close - 1) * 100).round(2)
    df['amplitude'] = ((df['最高'] - df['最低']) / prev_close * 100).round(2)

    df['v_dod'] = (df['换手率TR'] / df['换手率TR'].shift(1)).round(2)
    df['v_ma'] = (df['换手率TR'] / df['TA5']).round(2) if 'TA5' in df.columns else 1.0

    limit_up = float(p.get("p_limit_up", 9.8))
    limit_down = float(p.get("p_limit_down", -9.8))
    p_big_up = float(p.get("p_big_up", 5.0))
    p_mid_up = float(p.get("p_mid_up", 2.5))
    p_small_up = float(p.get("p_small_up", 0.0))
    p_flat = float(p.get("p_flat", 0.0))
    p_small_down = float(p.get("p_small_down", -2.5))
    p_mid_down = float(p.get("p_mid_down", -5.0))
    p_big_down = float(p.get("p_big_down", -9.8))

    df['is_close_limit_up'] = (df['p_change'] > limit_up) & (df['收盘'] == df['最高'])
    df['hit_limit_up'] = (df['high_change'] > limit_up) & (df['收盘'] < df['最高'])
    df['is_close_limit_down'] = (df['p_change'] < limit_down) & (df['收盘'] == df['最低'])
    df['hit_limit_down'] = (df['low_change'] < limit_down) & (df['收盘'] > df['最低'])

    def get_p_zone(change):
        if pd.isna(change): return "p_flat"
        if change > limit_up: return "p_limit_up"
        elif change > p_big_up: return "p_big_up"
        elif change > p_mid_up: return "p_mid_up"
        elif change > p_small_up: return "p_small_up"
        elif change == p_flat: return "p_flat"
        elif change >= p_small_down: return "p_small_down"
        elif change >= p_mid_down: return "p_mid_down"
        elif change >= p_big_down: return "p_big_down"
        else: return "p_limit_down"
    df['p_zone'] = df['p_change'].apply(get_p_zone)

    # --- K线形态严密识别 ---
    def get_k_shape(row):
        amp = row['最高'] - row['最低']
        if amp == 0: return "k_flat"
        
        open_p, close_p, high_p, low_p = row['开盘'], row['收盘'], row['最高'], row['最低']
        body = abs(close_p - open_p) / amp
        upper = (high_p - max(open_p, close_p)) / amp
        lower = (min(open_p, close_p) - low_p) / amp
        
        vals = sorted([body, upper, lower], reverse=True)
        max_v, mid_v, min_v = vals[0], vals[1], vals[2]
        
        if min_v <= 1e-5 and mid_v <= 1e-5: return "k_marubozu"
        marginality = min_v / (max_v + mid_v + 1e-5)
        domination = max_v / (mid_v + min_v + 1e-5)
        
        if marginality <= 0.05: return "k_marubozu_near"
        
        if domination >= 2.0:
            if body == max_v: return "k_body_dominant"
            if upper == max_v: return "k_upper_dominant"
            if lower == max_v: return "k_lower_dominant"
            
        if marginality <= 0.10:
            if (body == max_v and upper == mid_v) or (upper == max_v and body == mid_v): return "k_upper_heavy"
            if (body == max_v and lower == mid_v) or (lower == max_v and body == mid_v): return "k_lower_heavy"
            if (upper == max_v and lower == mid_v) or (lower == max_v and upper == mid_v): return "k_long_legged"
            
        return "k_normal"

    df['k_shape_A'] = df.apply(get_k_shape, axis=1)
    return df
