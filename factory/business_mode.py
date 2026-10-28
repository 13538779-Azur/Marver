# -*- coding: utf-8 -*-
"""Factory/business_mode.py —— 业务模式定义（写死，当前仅确认前测模式）"""

class BusinessMode:
    RETROSPECT = "Retrospect"   # 前测（回溯视角，已知结果，打标签）
    BACKTEST = "Backtest"       # 回测（历史沙盘模拟）
    PREDICT = "Predict"         # 预测（未知收益，概率推断）
    LIVE = "Live"               # 实盘（真实环境执行）

# 当前系统运行模式（写死为前测）
CURRENT_MODE = BusinessMode.RETROSPECT
