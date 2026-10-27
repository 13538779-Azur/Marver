# -*- coding: utf-8 -*-
"""
evaluator/rally.py —— 主升浪评价引擎 (9种交叉规则)
职责：读取 9 组公式配置，结合全局阈值，判定股票属于哪个评级。
"""

def evaluate_rally_grades(raw_metrics: dict, p: dict) -> str:
    """
    基于 9 种可配置交叉规则进行主升浪评级。
    """
    cum = raw_metrics.get("cumulative_return", 0.0)
    daily = raw_metrics.get("daily_avg", 0.0)
    
    def check_cond(cond_key, val):
        # 从全局参数 p 中查出对应阈值的数值
        if cond_key == "stage_S": return val >= float(p.get("stage_S", 75.0) or 75.0)
        if cond_key == "stage_A": return val >= float(p.get("stage_A", 50.0) or 50.0)
        if cond_key == "stage_B": return val >= float(p.get("stage_B", 25.0) or 25.0)
        if cond_key == "daily_S": return val >= float(p.get("daily_S", 7.5) or 7.5)
        if cond_key == "daily_A": return val >= float(p.get("daily_A", 5.0) or 5.0)
        if cond_key == "daily_B": return val >= float(p.get("daily_B", 2.5) or 2.5)
        return False

    # 从上到下遍历 9 种规则，命中即返回
    for i in range(1, 10):
        c_cum = p.get(f"rally_rule_{i}_cum_H", "stage_S")
        c_daily = p.get(f"rally_rule_{i}_daily_H", "daily_S")
        grade = p.get(f"rally_rule_{i}_grade_H", "")
        
        # 如果前端没有配这行的名字，跳过
        if not grade:
            continue
            
        if check_cond(c_cum, cum) and check_cond(c_daily, daily):
            return grade
            
    return "未达标"
