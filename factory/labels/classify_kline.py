# -*- coding: utf-8 -*-
"""candle_shape.py —— K线几何形态分类器（纯数学计算，无 IO）"""

def get_state(pct: float, th_zero: float, th_one_third: float, th_two_third: float) -> int:
    """将百分比映射到 0, 1, 2, 3 四个状态"""
    if pct <= th_zero: return 0
    if pct <= th_one_third: return 1
    if pct <= th_two_third: return 2
    return 3

def classify_kline(body_pct: float, upper_pct: float, lower_pct: float, 
                          th_zero=0.05, th_one_third=0.3333, th_two_third=0.6667, 
                          ratio_up=1.25, ratio_down=0.8) -> str:
    """吃三个百分比，吐一个形态标签"""
    
    if body_pct == 0 and upper_pct == 0 and lower_pct == 0:
        return "一字板"
        
    b = get_state(body_pct, th_zero, th_one_third, th_two_third)
    u = get_state(upper_pct, th_zero, th_one_third, th_two_third)
    l = get_state(lower_pct, th_zero, th_one_third, th_two_third)

    # 1. 实体绝对主导
    if b == 3:
        return "强实体大阳/大阴"

    # 2. 实体极小/无实体
    if b == 0:
        if u == 0 and l > 0: return "T字线"
        if l == 0 and u > 0: return "倒T字线"
        if u > 0 and l > 0:
            ratio = (upper_pct / lower_pct) if lower_pct > 0 else 999
            if ratio >= ratio_up: return "长上影十字星"
            if ratio <= ratio_down: return "长下影十字星"
            return "标准十字星"

    # 3. 正常K线常态
    if b in (1, 2) and u in (1, 2) and l in (1, 2):
        return "正常K线"

    # 4. 其他特征形态
    if b == 1 and u == 0 and l >= 2: return "光头长下影小实体"
    if b == 1 and l == 0 and u >= 2: return "光脚长上影小实体"
    
    return "其他特征形态"
