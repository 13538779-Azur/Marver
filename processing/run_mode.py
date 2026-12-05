# -*- coding: utf-8 -*-
"""run_mode.py —— 运行模式定义与校验

role: 运行模式常量（前测 / 回测 / 预测 / 实盘）与当前模式
not_do: 不切换模式、不落盘；CURRENT_MODE 写死为前测，切换属上层
surface: RunMode；CURRENT_MODE
debt: 原 verify_business_mode 算子已随 register_verify 移除；CURRENT_MODE 写死为前测，无切换开关
"""

class RunMode:
    PREV_TEST = "prev_test"     # 前测（回溯视角，打标签）
    BACK_TEST = "back_test"     # 回测（历史沙盘模拟）
    FORE_CAST = "fore_cast"     # 预测（面向未来的概率预测）
    LIVE_TRADE = "live_trade"   # 实盘（真实环境执行）

# 当前系统运行模式（写死为前测）
CURRENT_MODE = RunMode.PREV_TEST
