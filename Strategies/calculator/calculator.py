# -*- coding: utf-8 -*-
"""indicators/core.py —— 局部纯算法 (单边下跌专属)"""
import pandas as pd

def find_d0x(df_scope):
    """找锚点 D0x：区间内最低价"""
    return df_scope['最低'].idxmin()

def find_d1(df, d0x_idx):
    """找 MA60 拐点 D1"""
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                return i
    return None

def find_d2(df, d1_idx, d0x_idx, drop_days, p):
    """找地量 D2（A 规则定主锚点，B 规则算 offset）"""
    if d1_idx is None or d0x_idx is None or d1_idx > d0x_idx:
        return None

    # 获取 A/B 规则参数
    seg_A = int(p.get("d2_rule_A_seg_H", 30))
    step_A = int(p.get("d2_rule_A_step_H", 5))
    n_min_A = int(p.get("d2_rule_A_n_min_H", 10))
    n_max_A = int(p.get("d2_rule_A_n_max_H", 30))
    
    seg_B = int(p.get("d2_rule_B_seg_H", 15))
    step_B = int(p.get("d2_rule_B_step_H", 3))
    n_min_B = int(p.get("d2_rule_B_n_min_H", 9))
    n_max_B = int(p.get("d2_rule_B_n_max_H", 33))

    def get_n_back(seg, step, n_min, n_max):
        if seg <= 0:
            return n_min
        blocks = drop_days // seg
        n = n_min + step * blocks
        return min(max(n, n_min), n_max)

    n_back_A = get_n_back(seg_A, step_A, n_min_A, n_max_A)
    n_back_B = get_n_back(seg_B, step_B, n_min_B, n_max_B)

    def find_min_idx(n):
        if '换手率TR' not in df.columns:
            return None
        ta_n = df['换手率TR'].rolling(n).mean()
        seg = ta_n.loc[d1_idx:d0x_idx].dropna()
        if seg.empty:
            return None
        return seg.idxmin()

    d2_idx_A = find_min_idx(n_back_A)
    if d2_idx_A is None:
        return None

    d2_idx_B = find_min_idx(n_back_B)
    d2_offset = abs(d2_idx_A - d2_idx_B) if d2_idx_B is not None else None
    pd3_length = int(d0x_idx - d2_idx_A)

    return {
        "D2_idx": d2_idx_A,
        "pd2_length": n_back_A,
        "n_used": n_back_A,
        "pd3_length": pd3_length,
        "D2_offset": d2_offset
    }


def calc_phase_stats(df, start_i, end_i):
    """计算阶段统计特征"""
    if start_i > end_i: return {"len":0, "mean":0, "var":0}
    sub = df.loc[start_i:end_i]
    return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}

def find_all_rallies(df: pd.DataFrame, p: dict) -> list:
    """
    纯客观计算：找出所有以首板为起点、以动能衰竭为终点的波段，并计算其涨幅。
    不进行 25% 的门槛过滤。
    """
    rallies = []
    limit_up_ratio = float(p.get("limit_up_ratio_H", 9.8))
    
    start_idx = 0
    loop_count = 0  # 🚨 安全阀
    while start_idx < len(df) - 2:
        loop_count += 1
        if loop_count > 500:  # 强制跳出，防止死循环
            print("[Calculator] 多浪扫描超过 500 次，强制终止。")
            break
        t_idx = None
        # 找首板 T
        for i in range(start_idx, len(df)):
            if i == 0: continue
            chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
            is_limit_up = (chg >= limit_up_ratio) and (df.loc[i, '收盘'] == df.loc[i, '最高'])
            if is_limit_up:
                t_idx = i
                break
                
        if t_idx is None:
            break
            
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
        
        # 无论涨幅多少，全都记录下来
        days = max_idx - buy_idx + 1
        daily_avg = ((top_close / buy_close) ** (1 / days) - 1) * 100 if days > 1 else gain
        
        rallies.append({
            "t_date": str(df.loc[t_idx, '日期'].date()) if hasattr(df.loc[t_idx, '日期'], 'date') else str(df.loc[t_idx, '日期']),
            "buy_date": str(df.loc[buy_idx, '日期'].date()) if hasattr(df.loc[buy_idx, '日期'], 'date') else str(df.loc[buy_idx, '日期']),
            "top_date": str(df.loc[max_idx, '日期'].date()) if hasattr(df.loc[max_idx, '日期'], 'date') else str(df.loc[max_idx, '日期']),
            "gain": round(gain, 2),
            "days": days,
            "daily_avg": round(daily_avg, 2),
            "t_idx": t_idx,
            "buy_idx": buy_idx,
            "top_idx": max_idx
        })
            
        if end_idx is not None:
            start_idx = end_idx + 1
        else:
            break
            
    return rallies


def calc_cumulative_return(df: pd.DataFrame, start_idx: int, end_idx: int) -> float:
    """唯一区间收益计算器：(终点收盘价 / 起点收盘价 - 1) * 100"""
    if start_idx is None or end_idx is None or start_idx >= len(df) or end_idx >= len(df):
        return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    if start_close == 0:
        return None
    return round((end_close / start_close - 1) * 100, 2)


def is_d0x_feature(df, i, p):
    """判定第 i 日是否具备 D0x 特征（L1 创新低 + L2 防线不破）"""
    lookback = int(p.get("n_back_low_H", 60))
    window = int(p.get("defense_window_H", 5))

    if i is None or i < lookback:
        return {"is_L1": False, "is_L2": False}

    low_i = df.loc[i, '最低']
    prev_low = df.loc[i - lookback: i - 1, '最低'].min()
    is_L1 = low_i < prev_low

    if not is_L1:
        return {"is_L1": False, "is_L2": False}

    end_idx = min(i + window, len(df) - 1)
    if end_idx <= i:
        is_L2 = False
    else:
        min_low_after = df.loc[i + 1: end_idx, '最低'].min()
        is_L2 = min_low_after >= low_i

    return {"is_L1": is_L1, "is_L2": is_L2}


def check_signal(df, i, p):
    """判定第 i 日是否触发 A/B 起涨信号"""
    if i is None or i <= 0 or i >= len(df):
        return None

    chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
    ratio = df.loc[i, '换手率TR'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
    a_chg = float(p.get("a_chg", 4.5))
    a_lo = float(p.get("a_ratio_lo", 0.8))
    a_hi = float(p.get("a_ratio_hi", 2.0))

    if chg > a_chg and a_lo < ratio < a_hi:
        return "A"

    if i - 3 >= 0:
        chg_3d = (df.loc[i, '收盘'] / df.loc[i-3, '收盘'] - 1) * 100
        ratio_b = df.loc[i, 'TA3'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
        b_chg_3d = float(p.get("b_chg_3d", 7.5))
        b_lo = float(p.get("b_ratio_lo", 1.0))
        b_hi = float(p.get("b_ratio_hi", 1.5))

        if chg_3d > b_chg_3d and b_lo < ratio_b < b_hi:
            return "B"

    return None


def scan_false_signals(df, d1_idx, d0x_idx, p):
    """回测 [D1+1, D0x] 的反例窗口"""
    false_signals = []
    for i in range(d1_idx + 1, d0x_idx + 1):
        d0x_feat = is_d0x_feature(df, i, p)
        sig = check_signal(df, i, p)

        if d0x_feat["is_L1"] or sig:
            days_to_d0x = d0x_idx - i
            drawdown = (df.loc[d0x_idx, '收盘'] / df.loc[i, '收盘'] - 1) * 100 if df.loc[i, '收盘'] > 0 else 0

            jt = "none"
            if d0x_feat["is_L2"] and sig:
                jt = "coincide"
            elif d0x_feat["is_L2"]:
                jt = "d0x_only"
            elif sig:
                jt = "signal_only"

            false_signals.append({
                "idx": int(i),
                "has_d0x_L1": bool(d0x_feat["is_L1"]),
                "has_d0x_L2": bool(d0x_feat["is_L2"]),
                "signal": sig,
                "joint_type": jt,
                "days_to_d0x": int(days_to_d0x),
                "drawdown_to_d0x": float(round(drawdown, 2))
            })
    return false_signals


def find_d3(df, d0x_idx, p):
    """正向找 D3 (使用 check_signal)"""
    for i in range(d0x_idx + 1, len(df)):
        sig = check_signal(df, i, p)
        if sig:
            return i, sig
    return None, "rule_not_found"


def calc_refine_features(df, d1_idx, d3_idx, p):
    """16 精验：回扫 [D1, D3] 的逐日特征（复用 is_d0x_feature）"""
    if d1_idx is None:
        return []
        
    end_idx = d3_idx if d3_idx is not None else len(df) - 1
    refine_list = []
    
    for i in range(d1_idx, end_idx + 1):
        feat = is_d0x_feature(df, i, p)
        if not feat["is_L1"]:
            continue  # 只精验具备 L1 创新的的日子
            
        low_i = df.loc[i, '最低']
        break_day = None
        for j in range(i + 1, len(df)):
            if df.loc[j, '最低'] < low_i:
                break_day = j - i
                break
                
        if break_day is None:
            break_day = len(df) - 1 - i
            
        days_to_d3 = (d3_idx - i) if d3_idx is not None else None
        
        seq_end = min(i + break_day, len(df) - 1)
        vol_price_seq = []
        for j in range(i + 1, seq_end + 1):
            chg = (df.loc[j, '收盘'] / df.loc[j-1, '收盘'] - 1) * 100
            tr = df.loc[j, '换手率TR']
            ta5 = df.loc[j, 'TA5']
            ratio = tr / ta5 if ta5 > 0 else 0
            vol_price_seq.append({
                "d": int(j - i),
                "chg": float(round(chg, 2)),
                "ratio": float(round(ratio, 2))
            })
            
        date_val = df.loc[i, '日期']
        date_str = str(date_val.date()) if hasattr(date_val, 'date') else str(date_val)
        
        refine_list.append({
            "idx": i,
            "date": date_str,
            "is_L1": feat["is_L1"],
            "is_L2": feat["is_L2"],
            "is_L3": None,
            "days_to_break_Di": break_day,
            "days_to_D3": days_to_d3,
            "vol_price_sequence": vol_price_seq
        })
        
    return refine_list


def get_price_zone(p_change: float, p: dict) -> str:
    """
    根据日涨跌幅，返回对应的客观区间标签。
    逻辑严格遵循自上而下的瀑布流 (MECE)，以 0 为中轴。
    """
    if p_change > float(p.get("p_limit_up", 9.8)):
        return "p_limit_up"
    elif p_change > float(p.get("p_sharp_up", 7.5)):
        return "p_sharp_up"
    elif p_change > float(p.get("p_big_up", 4.5)):
        return "p_big_up"
    elif p_change > 0:
        return "p_small_up"
    elif p_change == 0:
        return "p_flat"
    elif p_change >= float(p.get("p_small_down", -1.5)):
        return "p_small_down"
    elif p_change >= float(p.get("p_big_down", -4.5)):
        return "p_big_down"
    elif p_change >= float(p.get("p_sharp_down", -7.5)):
        return "p_sharp_down"
    else:
        return "p_limit_down"



def calc_daily_probes(df, p):
    """
    计算日线基础探针：布尔形态 + 涨跌幅瀑布流分档。
    包含涨跌停的硬校验条件。
    """
    import pandas as pd
    import numpy as np

    if '收盘' not in df.columns:
        return df

    # 1. 计算涨跌幅 (基于前复权)
    df['p_change'] = df['收盘'].pct_change() * 100

    # 2. 计算涨停/跌停价 (基于参数或默认9.8%)
    limit_up_pct = float(p.get("limit_up_pct", 9.8))
    limit_down_pct = float(p.get("limit_down_pct", -9.8))
    
    prev_close = df['收盘'].shift(1)
    # 使用 round(2) 防止浮点精度误差 (如 10.000001)
    limit_up_price = (prev_close * (1 + limit_up_pct / 100)).round(2)
    limit_down_price = (prev_close * (1 + limit_down_pct / 100)).round(2)

    # 3. 布尔探针 (涨跌停条件)
    # 收盘封死涨停
    df['is_close_limit_up'] = df['收盘'] >= limit_up_price
    # 触及涨停未封 (最高价达到，但收盘没到)
    df['hit_limit_up'] = (df['最高'] >= limit_up_price) & (df['收盘'] < limit_up_price)
    
    # 收盘封死跌停
    df['is_close_limit_down'] = df['收盘'] <= limit_down_price
    # 触及跌停未封
    df['hit_limit_down'] = (df['最低'] <= limit_down_price) & (df['收盘'] > limit_down_price)

    # 4. 涨跌幅分档 (瀑布流逻辑，以 0 为中轴，确保 MECE)
    def get_p_zone(change):
        if pd.isna(change): return "p_flat"
        if change > float(p.get("p_limit_up", 9.8)): return "p_limit_up"
        elif change > float(p.get("p_big_up", 5.0)): return "p_big_up"
        elif change > float(p.get("p_mid_up", 2.5)): return "p_mid_up"
        elif change > 0: return "p_small_up"
        elif change == 0: return "p_flat"
        elif change >= float(p.get("p_small_down", -2.5)): return "p_small_down"
        elif change >= float(p.get("p_mid_down", -5.0)): return "p_mid_down"
        elif change >= float(p.get("p_limit_down", -9.8)): return "p_big_down"
        else: return "p_limit_down"

    df['p_zone'] = df['p_change'].apply(get_p_zone)

    return df
