# -*- coding: utf-8 -*-
"""factory/operators/features.py —— 纯特征计算"""
import pandas as pd
import numpy as np

def calc_cumulative_return(df: pd.DataFrame, start_idx: int, end_idx: int) -> float:
    """唯一区间收益计算器"""
    if start_idx is None or end_idx is None or start_idx >= len(df) or end_idx >= len(df): return None
    start_close = float(df.loc[start_idx, '收盘'])
    end_close = float(df.loc[end_idx, '收盘'])
    if start_close == 0: return None
    return round((end_close / start_close - 1) * 100, 2)

def calc_phase_stats(df, start_i, end_i):
    """计算阶段统计特征"""
    if start_i > end_i: return {"len":0, "mean":0, "var":0}
    sub = df.loc[start_i:end_i]
    return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}

def calc_daily_probes(df, p):
    """量价字典与K线形态识别"""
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
            
        if p.get("w_output_normal", True): return "k_normal"
        else: return None

    df['k_shape_A'] = df.apply(get_k_shape, axis=1)
    return df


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
                "d": j - i,
                "chg": round(chg, 2),
                "ratio": round(ratio, 2)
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


# --- 从 deprecated_bak 恢复的验证规则 ---
# -*- coding: utf-8 -*-
"""evaluator/verify.py —— 局部形态评价 (单边下跌专属)"""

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
