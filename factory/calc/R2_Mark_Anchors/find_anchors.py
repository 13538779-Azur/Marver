# -*- coding: utf-8 -*-
"""Factory/calc/R2_Mark_Anchors/find_anchors.py —— 纯锚点定位 (无阻断逻辑)"""
import pandas as pd
from Factory.calc.registry import register_operator, register_outputs

@register_operator("calc_find_d0x")
@register_outputs(["d0x_idx", "d0x_date", "d0_date", "d0x_close", "d0x_ma60", "has_d0x"])
def calc_find_d0x(context: dict, params: dict) -> dict:
    """分段比较法：起点阈值截断 + 前后60天循环比大小"""
    df = context.get("df")
    if df is None or df.empty:
        return {"features": {"has_d0x": False}}

    d0x_init_start = params.get("d0x_init_start", "2026-01-01")
    step = int(params.get("d0x_n_back", 60))
    
    df = df.copy()
    df['日期'] = pd.to_datetime(df['日期'])
    start_date = pd.to_datetime(d0x_init_start)
    
    df_scope = df[df['日期'] >= start_date].sort_values(by='日期').reset_index(drop=True)
    if df_scope.empty:
        return {"features": {"has_d0x": False}}
        
    current_end = len(df_scope) - 1
    
    while current_end >= 0:
        start_A = max(0, current_end - step + 1)
        window_A = df_scope.iloc[start_A : current_end + 1]
        p_idx_A = window_A['最低'].idxmin()
        p_val_A = float(df_scope.loc[p_idx_A, '最低'])
        
        if start_A == 0:
            return _build_d0x_result(df_scope, p_idx_A)
            
        end_B = start_A - 1
        start_B = max(0, end_B - step + 1)
        window_B = df_scope.iloc[start_B : end_B + 1]
        p_idx_B = window_B['最低'].idxmin()
        p_val_B = float(df_scope.loc[p_idx_B, '最低'])
        
        if p_val_B < p_val_A:
            current_end = p_idx_B
        else:
            return _build_d0x_result(df_scope, p_idx_A)
            
    return {"features": {"has_d0x": False}}

def _build_d0x_result(df, p_idx):
    return {
        "features": {
            "d0x_idx": p_idx,
            "d0x_date": str(df.loc[p_idx, '日期'].date()),
            "d0_date": str(df.loc[p_idx, '日期'].date()),
            "d0x_close": float(df.loc[p_idx, '收盘']),
            "d0x_ma60": float(df.loc[p_idx, 'MA60']) if 'MA60' in df.columns and not pd.isna(df.loc[p_idx, 'MA60']) else None,
            "has_d0x": True
        }
    }

@register_operator("calc_find_d0x_slide_window")
@register_outputs(["slide_d0x_idx", "slide_d0x_date", "slide_d0x_close", "has_slide_d0x"])
def calc_find_d0x_slide_window(context: dict, params: dict) -> dict:
    """滑动窗口找 D0x：end回溯60日，向前比较两个60日窗口的最低价"""
    df = context.get("df")
    if df is None or df.empty:
        return {"features": {"has_slide_d0x": False}}

    df = df.copy().sort_values(by='日期').reset_index(drop=True)
    
    d0x_init_start = params.get("d0x_init_start", None)
    if d0x_init_start:
        start_date = pd.to_datetime(d0x_init_start)
        df = df[df['日期'] >= start_date].reset_index(drop=True)

    step = int(params.get("d0x_n_back", 60))
    current_end = len(df) - 1
    
    while current_end >= step:
        start_A = current_end - step + 1
        window_A = df.iloc[start_A : current_end + 1]
        min_A = float(window_A['最低'].min())
        
        end_B = start_A - 1
        start_B = max(0, end_B - step + 1)
        window_B = df.iloc[start_B : end_B + 1]
        
        if window_B.empty:
            break
            
        min_B = float(window_B['最低'].min())
        
        if min_B > min_A:
            current_end = end_B
        else:
            combined_window = df.iloc[start_B : current_end + 1]
            p_idx = combined_window['最低'].idxmin()
            return {
                "features": {
                    "slide_d0x_idx": p_idx,
                    "slide_d0x_date": str(df.loc[p_idx, '日期'].date()),
                    "slide_d0x_close": float(df.loc[p_idx, '收盘']),
                    "has_slide_d0x": True
                }
            }

    p_idx = df['最低'].idxmin()
    return {
        "features": {
            "slide_d0x_idx": p_idx,
            "slide_d0x_date": str(df.loc[p_idx, '日期'].date()),
            "slide_d0x_close": float(df.loc[p_idx, '收盘']),
            "has_slide_d0x": True
        }
    }

# ==========================================
# 下方为恢复的 D1 / D2 / D3 原始算法 (暂未改造为标准单元)
# ==========================================

def calc_find_d1(df, d0x_idx):
    """找 MA60 拐点 D1"""
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                return i
    return None

def calc_find_d2(df, d1_idx, d0x_idx, drop_days, p):
    """找地量 D2（A 规则定主锚点，B 规则算 offset）"""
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
        "D2_idx": d2_idx_A, 
        "pd2_length": n_back_A, 
        "n_used": n_back_A,
        "pd3_length": pd3_length, 
        "D2_offset": d2_offset
    }

def calc_find_d3_as_dh1(df, d0x_idx, t_idx, p):
    """上帝视角：D3 = [D0x, T] 区间的次高价日"""
    if d0x_idx is None or t_idx is None or d0x_idx >= t_idx:
        return None, "rule_not_found", None
        
    search_df = df.loc[d0x_idx:t_idx]
    if search_df.empty:
        return None, "rule_not_found", None
        
    max_idx = search_df['最高'].idxmax()
    pre_max_df = df.loc[d0x_idx:max_idx - 1] if max_idx > d0x_idx else pd.DataFrame()
    
    if not pre_max_df.empty:
        second_max_idx = pre_max_df['最高'].idxmax()
    else:
        post_max_df = df.loc[max_idx + 1:t_idx]
        if not post_max_df.empty:
            second_max_idx = post_max_df['最高'].idxmax()
        else:
            return None, "rule_not_found", None

    d3_days = second_max_idx - d0x_idx
    return second_max_idx, "DH1", d3_days

@register_operator("calc_get_back_window")
def calc_get_back_window(df: pd.DataFrame, end_idx: int, lookback_days: int) -> pd.DataFrame:
    """向前回溯：获取截止到 end_idx 的前 lookback_days 天窗口"""
    if df is None or df.empty or end_idx < 0:
        return pd.DataFrame()
    start_idx = max(0, end_idx - lookback_days + 1)
    return df.iloc[start_idx : end_idx + 1]

@register_operator("calc_compare_min_price")
def calc_compare_min_price(window_a: pd.DataFrame, window_b: pd.DataFrame) -> str:
    """比较两个窗口的最低价：返回 'A' (A更低), 'B' (B更低), 'EQUAL' (相等)"""
    if window_a.empty or window_b.empty:
        return "INVALID"
    
    min_a = float(window_a['最低'].min())
    min_b = float(window_b['最低'].min())
    
    if min_a < min_b:
        return "A"
    elif min_b < min_a:
        return "B"
    else:
        return "EQUAL"
