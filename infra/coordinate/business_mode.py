# -*- coding: utf-8 -*-
"""Infra/coordinate/business_mode.py —— 业务模式定义"""

class BusinessMode:
    PREV_TEST = "prev_test"     # 前测（回溯视角，打标签）
    BACK_TEST = "back_test"     # 回测（历史沙盘模拟）
    FORE_CAST = "fore_cast"     # 预测（面向未来的概率预测）
    LIVE_TRADE = "live_trade"   # 实盘（真实环境执行）

# 当前系统运行模式（写死为前测）
CURRENT_MODE = BusinessMode.PREV_TEST
