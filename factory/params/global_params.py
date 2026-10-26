# -*- coding: utf-8 -*-
"""全局参数默认值 (对应 DB: Global_Eval) - 严格遵循 5 大评价维度"""

DEFAULT_GLOBAL = {
    # ================= 第一类：日线基础（纯客观，无二义性） =================
    # 虽然客观，但振幅等指标的极值过滤可能需要人为设定
    "base_amp_min": 1.0,     # 振幅合理下限 (%) - 占位
    "base_amp_max": 15.0,    # 振幅极值过滤 (%) - 占位
    "base_vol_ratio": 1.5,   # 量比异动参考线 - 占位

    # ================= 第二类：收益与风险（相对客观，人类设阈值） =================
    # MVP 阶段当前在用！
    "stage_S": 30.0,         # 累积涨幅 S级下限 (%)
    "stage_A": 15.0,         # 累积涨幅 A级下限 (%)
    "stage_B": 5.0,          # 累积涨幅 B级下限 (%)
    "stage_daily_ret": 1.5,  # 日均涨幅下限 (%)
    
    "daily_S": 2.5,          # 日均涨幅 S级下限 (%)
    "daily_A": 1.5,          # 日均涨幅 A级下限 (%)
    "daily_B": 0.5,          # 日均涨幅 B级下限 (%)
    "daily_C": 0.0,          # 日均涨幅 C级下限 (%)
    # --- 流水线阻断开关 (默认 False 宽容，True 严格) ---
    "strict_mode_S01_H": False,  # 找底失败是否中断
    "strict_mode_S02_H": False,  # 找拐点失败是否中断
    "strict_mode_S03_H": False,  # 找地量失败是否中断
    "strict_mode_S04_H": False,  # 找异动失败是否中断

    "single_day_drawdown_s_H": -5.0,  # 单日回撤 S级下限 (%)
    "single_day_drawdown_a_H": -8.0,  # 单日回撤 A级下限 (%)
    "daily_drawdown_H": -3.0,         # 日均回撤下限 (%)
    "daily_drawdown_b_H": -10.0,     # 日均回撤 B级下限 (%)
    "daily_drawdown_a_H": -15.0,     # 日均回撤 A级下限 (%)
    "daily_drawdown_s_H": -20.0,     # 日均回撤 S级下限 (%)
    "stage_max_dd": -15.0,   # 阶段最大回撤红线 (%)
    
    # 布尔关系占位
    "enable_touch_limit_up": True,  # 是否启用触及涨停作为收益加分项

    # ================= 第三类：资金类+概率类（直接挂钩结果） =================
    # 占位，未来增加仓位定义
    "fund_sharpe": 1.5,      # 夏普比率目标
    "fund_sortino": 2.0,     # 索提诺比率目标
    "fund_calmar": 1.0,      # 卡玛比率目标
    "prob_threshold": 60.0,  # 信号发生概率门槛 (%)
    "target_position": 0.5,  # 目标仓位定义 (占位)

    # ================= 第四类：意图识别（相对主观） =================
    # 占位
    "intent_absorb_score": 0.8, # 吸筹识别分数门槛
    "intent_washout_score": 0.7,# 洗盘识别分数门槛

    # ================= 第五类：外部响应（相对主观，情绪面） =================
    # 占位
    "ext_signal_turnover": 5.0, # 信号日/启动日换手比门槛
    "ext_market_resonance": 0.6,# 市场共振情绪阈值


    # --- 2.2 主升浪评价规则组 (16组) ---
    "rally_group_1_name_H": "S+",
    "rally_group_1_enable_H": True,
    "rally_group_1_cond_a_H": "stage_S",
    "rally_group_1_op1_H": "AND",
    "rally_group_1_cond_b_H": "daily_S",
    "rally_group_1_op2_H": "NOT",
    "rally_group_1_cond_c_H": "daily_drawdown_H",
    "rally_group_1_op3_H": "AND",
    "rally_group_1_cond_d_H": "single_day_drawdown_s_H",
    "rally_group_2_name_H": "",
    "rally_group_2_enable_H": False,
    "rally_group_2_cond_a_H": "stage_S",
    "rally_group_2_op1_H": "AND",
    "rally_group_2_cond_b_H": "daily_S",
    "rally_group_2_op2_H": "AND",
    "rally_group_2_cond_c_H": "daily_drawdown_max",
    "rally_group_2_op3_H": "AND",
    "rally_group_2_cond_d_H": "drawdown_days_max",
    "rally_group_3_name_H": "",
    "rally_group_3_enable_H": False,
    "rally_group_3_cond_a_H": "stage_S",
    "rally_group_3_op1_H": "AND",
    "rally_group_3_cond_b_H": "daily_S",
    "rally_group_3_op2_H": "AND",
    "rally_group_3_cond_c_H": "daily_drawdown_max",
    "rally_group_3_op3_H": "AND",
    "rally_group_3_cond_d_H": "drawdown_days_max",
    "rally_group_4_name_H": "",
    "rally_group_4_enable_H": False,
    "rally_group_4_cond_a_H": "stage_S",
    "rally_group_4_op1_H": "AND",
    "rally_group_4_cond_b_H": "daily_S",
    "rally_group_4_op2_H": "AND",
    "rally_group_4_cond_c_H": "daily_drawdown_max",
    "rally_group_4_op3_H": "AND",
    "rally_group_4_cond_d_H": "drawdown_days_max",
    "rally_group_5_name_H": "",
    "rally_group_5_enable_H": False,
    "rally_group_5_cond_a_H": "stage_S",
    "rally_group_5_op1_H": "AND",
    "rally_group_5_cond_b_H": "daily_S",
    "rally_group_5_op2_H": "AND",
    "rally_group_5_cond_c_H": "daily_drawdown_max",
    "rally_group_5_op3_H": "AND",
    "rally_group_5_cond_d_H": "drawdown_days_max",
    "rally_group_6_name_H": "",
    "rally_group_6_enable_H": False,
    "rally_group_6_cond_a_H": "stage_S",
    "rally_group_6_op1_H": "AND",
    "rally_group_6_cond_b_H": "daily_S",
    "rally_group_6_op2_H": "AND",
    "rally_group_6_cond_c_H": "daily_drawdown_max",
    "rally_group_6_op3_H": "AND",
    "rally_group_6_cond_d_H": "drawdown_days_max",
    "rally_group_7_name_H": "",
    "rally_group_7_enable_H": False,
    "rally_group_7_cond_a_H": "stage_S",
    "rally_group_7_op1_H": "AND",
    "rally_group_7_cond_b_H": "daily_S",
    "rally_group_7_op2_H": "AND",
    "rally_group_7_cond_c_H": "daily_drawdown_max",
    "rally_group_7_op3_H": "AND",
    "rally_group_7_cond_d_H": "drawdown_days_max",
    "rally_group_8_name_H": "",
    "rally_group_8_enable_H": False,
    "rally_group_8_cond_a_H": "stage_S",
    "rally_group_8_op1_H": "AND",
    "rally_group_8_cond_b_H": "daily_S",
    "rally_group_8_op2_H": "AND",
    "rally_group_8_cond_c_H": "daily_drawdown_max",
    "rally_group_8_op3_H": "AND",
    "rally_group_8_cond_d_H": "drawdown_days_max",
    "rally_group_9_name_H": "",
    "rally_group_9_enable_H": False,
    "rally_group_9_cond_a_H": "stage_S",
    "rally_group_9_op1_H": "AND",
    "rally_group_9_cond_b_H": "daily_S",
    "rally_group_9_op2_H": "AND",
    "rally_group_9_cond_c_H": "daily_drawdown_max",
    "rally_group_9_op3_H": "AND",
    "rally_group_9_cond_d_H": "drawdown_days_max",
    "rally_group_10_name_H": "",
    "rally_group_10_enable_H": False,
    "rally_group_10_cond_a_H": "stage_S",
    "rally_group_10_op1_H": "AND",
    "rally_group_10_cond_b_H": "daily_S",
    "rally_group_10_op2_H": "AND",
    "rally_group_10_cond_c_H": "daily_drawdown_max",
    "rally_group_10_op3_H": "AND",
    "rally_group_10_cond_d_H": "drawdown_days_max",
    "rally_group_11_name_H": "",
    "rally_group_11_enable_H": False,
    "rally_group_11_cond_a_H": "stage_S",
    "rally_group_11_op1_H": "AND",
    "rally_group_11_cond_b_H": "daily_S",
    "rally_group_11_op2_H": "AND",
    "rally_group_11_cond_c_H": "daily_drawdown_max",
    "rally_group_11_op3_H": "AND",
    "rally_group_11_cond_d_H": "drawdown_days_max",
    "rally_group_12_name_H": "",
    "rally_group_12_enable_H": False,
    "rally_group_12_cond_a_H": "stage_S",
    "rally_group_12_op1_H": "AND",
    "rally_group_12_cond_b_H": "daily_S",
    "rally_group_12_op2_H": "AND",
    "rally_group_12_cond_c_H": "daily_drawdown_max",
    "rally_group_12_op3_H": "AND",
    "rally_group_12_cond_d_H": "drawdown_days_max",
    "rally_group_13_name_H": "",
    "rally_group_13_enable_H": False,
    "rally_group_13_cond_a_H": "stage_S",
    "rally_group_13_op1_H": "AND",
    "rally_group_13_cond_b_H": "daily_S",
    "rally_group_13_op2_H": "AND",
    "rally_group_13_cond_c_H": "daily_drawdown_max",
    "rally_group_13_op3_H": "AND",
    "rally_group_13_cond_d_H": "drawdown_days_max",
    "rally_group_14_name_H": "",
    "rally_group_14_enable_H": False,
    "rally_group_14_cond_a_H": "stage_S",
    "rally_group_14_op1_H": "AND",
    "rally_group_14_cond_b_H": "daily_S",
    "rally_group_14_op2_H": "AND",
    "rally_group_14_cond_c_H": "daily_drawdown_max",
    "rally_group_14_op3_H": "AND",
    "rally_group_14_cond_d_H": "drawdown_days_max",
    "rally_group_15_name_H": "",
    "rally_group_15_enable_H": False,
    "rally_group_15_cond_a_H": "stage_S",
    "rally_group_15_op1_H": "AND",
    "rally_group_15_cond_b_H": "daily_S",
    "rally_group_15_op2_H": "AND",
    "rally_group_15_cond_c_H": "daily_drawdown_max",
    "rally_group_15_op3_H": "AND",
    "rally_group_15_cond_d_H": "drawdown_days_max",
    "rally_group_16_name_H": "",
    "rally_group_16_enable_H": False,
    "rally_group_16_cond_a_H": "stage_S",
    "rally_group_16_op1_H": "AND",
    "rally_group_16_cond_b_H": "daily_S",
    "rally_group_16_op2_H": "AND",
    "rally_group_16_cond_c_H": "daily_drawdown_max",
    "rally_group_16_op3_H": "AND",
    "rally_group_16_cond_d_H": "drawdown_days_max",

    # --- 2.2 主升浪 9 种交叉评价规则 ---
    "rally_rule_1_cum_H": "stage_S",
    "rally_rule_1_daily_H": "daily_S",
    "rally_rule_1_grade_H": "S+",
    "rally_rule_2_cum_H": "stage_S",
    "rally_rule_2_daily_H": "daily_S",
    "rally_rule_2_grade_H": "S+",
    "rally_rule_3_cum_H": "stage_S",
    "rally_rule_3_daily_H": "daily_S",
    "rally_rule_3_grade_H": "S+",
    "rally_rule_4_cum_H": "stage_S",
    "rally_rule_4_daily_H": "daily_S",
    "rally_rule_4_grade_H": "S+",
    "rally_rule_5_cum_H": "stage_S",
    "rally_rule_5_daily_H": "daily_S",
    "rally_rule_5_grade_H": "S+",
    "rally_rule_6_cum_H": "stage_S",
    "rally_rule_6_daily_H": "daily_S",
    "rally_rule_6_grade_H": "S+",
    "rally_rule_7_cum_H": "stage_S",
    "rally_rule_7_daily_H": "daily_S",
    "rally_rule_7_grade_H": "S+",
    "rally_rule_8_cum_H": "stage_S",
    "rally_rule_8_daily_H": "daily_S",
    "rally_rule_8_grade_H": "S+",
    "rally_rule_9_cum_H": "stage_S",
    "rally_rule_9_daily_H": "daily_S",
    "rally_rule_9_grade_H": "S+",
}
