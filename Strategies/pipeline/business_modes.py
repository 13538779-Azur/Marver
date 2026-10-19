# -*- coding: utf-8 -*-
"""
Marver 核心业务模式定义 (Business Modes)

三种模式共用底层 T01~T04 流水线，但输入边界、已知条件、输出目标不同。
"""

class BusinessMode:
    def __init__(self, mode_id, name, description, is_god_view):
        self.mode_id = mode_id
        self.name = name
        self.description = description
        self.is_god_view = is_god_view # 是否开启上帝视角（已知结果反推）

# 1. 前测研究 / 逆向工程
PREVIOUS_RESEARCH = BusinessMode(
    mode_id="previous_research",
    name="前测研究",
    description="输入已知走出特定形态的样本股，反推其特征与规则（上帝视角）。",
    is_god_view=True
)

# 2. 历史回测
BACKTEST = BusinessMode(
    mode_id="backtest",
    name="历史回测",
    description="输入规则与全市场股票池，验证资金曲线与收益风险。",
    is_god_view=False
)

# 3. 未来预测
PREDICT = BusinessMode(
    mode_id="predict",
    name="未来预测",
    description="输入规则与最新市场数据，输出下一交易日的选股名单。",
    is_god_view=False
)

ALL_MODES = [PREVIOUS_RESEARCH, BACKTEST, PREDICT]
