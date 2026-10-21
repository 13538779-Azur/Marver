# -*- coding: utf-8 -*-
"""
evaluator/rally.py —— 主升浪评价引擎 (公式解析器)
职责：读取 16 组公式配置，结合全局阈值和真实数值，判定股票属于哪个评级。
"""

def evaluate_condition(cond_key, raw_metrics, p):
    """
    根据条件 Key，比较客观数值和全局阈值，返回布尔值。
    """
    # 提取实际数值（如果没算出来，默认给 0 以便防呆）
    actual_cum = raw_metrics.get("cumulative_return", 0.0)
    actual_daily = raw_metrics.get("daily_avg", 0.0)
    actual_single_dd = raw_metrics.get("single_day_drawdown", 0.0)
    actual_daily_dd = raw_metrics.get("daily_drawdown", 0.0)

    # 收益类条件
    if cond_key == "stage_S": return actual_cum >= p.get("stage_S", 75.0)
    if cond_key == "stage_A": return actual_cum >= p.get("stage_A", 50.0)
    if cond_key == "stage_B": return actual_cum >= p.get("stage_B", 25.0)
    if cond_key == "stage_C": return actual_cum >= p.get("stage_C", 0.0)

    if cond_key == "daily_S": return actual_daily >= p.get("daily_S", 2.5)
    if cond_key == "daily_A": return actual_daily >= p.get("daily_A", 1.5)
    if cond_key == "daily_B": return actual_daily >= p.get("daily_B", 0.5)
    if cond_key == "daily_C": return actual_daily >= p.get("daily_C", 0.0)

    # 回撤类条件 (注意：回撤是负数，比如 -2.0 > -5.0 代表回撤小，通过)
    if cond_key == "single_day_drawdown_s_H": return actual_single_dd >= p.get("single_day_drawdown_s_H", -5.0)
    if cond_key == "single_day_drawdown_a_H": return actual_single_dd >= p.get("single_day_drawdown_a_H", -8.0)
    if cond_key == "daily_drawdown_H": return actual_daily_dd >= p.get("daily_drawdown_H", -3.0)
    
    # 如果是不认识的条件，默认返回 False
    return False

def evaluate_rally_grades(raw_metrics, p):
    """
    遍历 16 组公式，返回最终评级。
    :param raw_metrics: 真实客观数值字典 (如 {'cumulative_return': 80.0, ...})
    :param p: 全局参数字典 (包含 16 组配置)
    :return: str, 匹配到的评级名称 (如 "S+", "S")，如果没有匹配到则返回 "未达标"
    """
    for i in range(1, 17):
        # 1. 检查是否启用（如果 name 为空，直接跳过）
        group_name = p.get(f"rally_group_{i}_name_H", "")
        if not group_name:
            continue

        # 2. 获取条件和操作符
        cond_a = p.get(f"rally_group_{i}_cond_a_H", "stage_S")
        op1 = p.get(f"rally_group_{i}_op1_H", "AND")
        cond_b = p.get(f"rally_group_{i}_cond_b_H", "daily_S")
        
        op2 = p.get(f"rally_group_{i}_op2_H", "AND")
        
        cond_c = p.get(f"rally_group_{i}_cond_c_H", "single_day_drawdown_s_H")
        op3 = p.get(f"rally_group_{i}_op3_H", "AND")
        
        # 天数是用户输入的数值（比如 1），代表判断天数是否超标
        days_limit = float(p.get(f"rally_group_{i}_cond_d_H", 0) or 0)
        # 假设 raw_metrics 里有实际回撤天数，如果算不出来默认给 0
        actual_days = float(raw_metrics.get("drawdown_days", 0))

        # 3. 计算收益层 (布尔值)
        val_a = evaluate_condition(cond_a, raw_metrics, p)
        val_b = evaluate_condition(cond_b, raw_metrics, p)
        if op1 == "AND": result_revenue = val_a and val_b
        elif op1 == "OR": result_revenue = val_a or val_b
        else: result_revenue = val_a and val_b # 兜底

        # 4. 计算回撤层 (布尔值)
        val_c = evaluate_condition(cond_c, raw_metrics, p)
        # 天数逻辑：天数越小越好，不能超出限制
        val_d = actual_days <= days_limit
        if op3 == "AND": result_drawdown = val_c and val_d
        elif op3 == "OR": result_drawdown = val_c or val_d
        else: result_drawdown = val_c and val_d # 兜底

        # 5. 大逻辑组合 (中间的逻辑符)
        if op2 == "AND": final_result = result_revenue and result_drawdown
        elif op2 == "OR": final_result = result_revenue or result_drawdown
        elif op2 == "NOT": final_result = result_revenue and (not result_drawdown) # NOT 表示收益层 AND 非回撤层
        else: final_result = result_revenue and result_drawdown # 兜底

        # 6. 如果匹配成功，直接返回这个评级名称
        if final_result:
            return group_name

    return "未达标"

if __name__ == "__main__":
    # ==========================================
    # 本地测试用例：模拟引擎跑一遍
    # ==========================================
    print("🧪 开始测试 rally.py 公式引擎...")
    
    # 模拟数据库中读取到的 16 组配置（这里手写一个 S+ 的配置做测试）
    mock_params = {
        "stage_S": 75.0,
        "stage_A": 50.0,
        "daily_S": 2.5,
        "single_day_drawdown_a_H": -8.0,
        "daily_drawdown_H": -3.0,
        # 主升浪01 配置：收益达标 AND 回撤天数不大于1
        "rally_group_1_name_H": "S+",
        "rally_group_1_cond_a_H": "stage_S",
        "rally_group_1_op1_H": "AND",
        "rally_group_1_cond_b_H": "daily_S",
        "rally_group_1_op2_H": "AND", # 这里用 AND 比较直观
        "rally_group_1_cond_c_H": "single_day_drawdown_a_H",
        "rally_group_1_op3_H": "AND",
        "rally_group_1_cond_d_H": 1,  # 天数不超过 1 天
    }

    # 测试股票 1：极优形态（涨幅 80%，日均 3%，单日回撤 -2%，回撤天数 0）
    stock_good = {
        "cumulative_return": 80.0,
        "daily_avg": 3.0,
        "single_day_drawdown": -2.0,
        "drawdown_days": 0
    }
    grade_good = evaluate_rally_grades(stock_good, mock_params)
    print(f"  👉 极优形态 (80%涨幅, 0天回撤): 评级 = {grade_good} (预期 S+)")

    # 测试股票 2：回撤天数过长（涨幅达标，但回撤用了 3 天）
    stock_bad_days = {
        "cumulative_return": 80.0,
        "daily_avg": 3.0,
        "single_day_drawdown": -2.0,
        "drawdown_days": 3
    }
    grade_bad_days = evaluate_rally_grades(stock_bad_days, mock_params)
    print(f"  👉 回撤天数超标 (3天回撤): 评级 = {grade_bad_days} (预期 未达标)")

    print("✅ 测试完毕！")
