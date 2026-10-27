# -*- coding: utf-8 -*-
"""factory/operators/anchors.py —— 纯锚点定位 (无阻断逻辑)"""
import pandas as pd
from Factory.calc.registry import register_operator, register_outputs

@register_operator("calc_find_d0x")
@register_outputs(["d0x_idx", "d0x_low", "d0x_close", "has_d0x"])
@register_operator("calc_find_d0x")
@register_outputs(["d0x_idx", "d0x_close", "d0x_ma60", "has_d0x"])
def calc_find_d0x(context: dict, params: dict) -> dict:
    """分段逆向搜索并验证 D0x (带 n_back 约束)"""
    df = context.get("df")
    if df is None or df.empty:
        return {"features": {"has_d0x": False}}

    base_date = params.get("base_date", df['日期'].max())
    import pandas as pd
    base_date = pd.to_datetime(base_date)
    
    base_idxs = df.index[df['日期'] <= base_date].tolist()
    if not base_idxs:
        return {"features": {"has_d0x": False}}
    base_idx = base_idxs[-1]

    step_days = 60
    current_end = base_idx
    current_start = max(0, current_end - 80)
    
    # 从参数中获取 n_back，默认 60
    n_back = int(params.get("p_n_back", 60))

    while True:
        window = df.loc[current_start:current_end]
        if window.empty:
            break
            
        # 找当前窗口的最低价位置
        candidate_idx = window['最低'].idxmin()
        candidate_low = window.loc[candidate_idx, '最低']
        
        # Verify: 验证候选点是不是过去 n_back 天内的绝对低点
        verify_start = max(0, candidate_idx - n_back + 1)
        verify_window = df.loc[verify_start:candidate_idx]
        
        if candidate_low == verify_window['最低'].min():
            # 验证通过，确实是新低
            d0x_idx = candidate_idx
            # 强制转 float，避免 Decimal 影响全市场计算速度
            d0x_close = float(df.loc[d0x_idx, '收盘'])
            d0x_ma60 = float(df.loc[d0x_idx, 'MA60']) if 'MA60' in df.columns else None
            
            return {
                "features": {
                    "d0x_idx": d0x_idx,
                    "d0x_close": d0x_close,
                    "d0x_ma60": d0x_ma60,
                    "has_d0x": True
                }
            }
        else:
            # 验证未通过，说明真正的低点还在更前面
            current_end = current_start - 1
            current_start = max(0, current_end - step_days)
            if current_end <= 0:
                break

    return {"features": {"has_d0x": False}}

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
