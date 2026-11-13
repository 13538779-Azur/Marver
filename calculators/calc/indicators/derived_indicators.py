# -*- coding: utf-8 -*-
"""derived_indicators.py —— 衍生指标

基于基础指标的二次计算：区间收益、运行天数、日均、阶段统计。
"""
import pandas as pd
from infra.contracts.registry import register_function
