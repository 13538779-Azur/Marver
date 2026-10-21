### 修复 work_orders.py 直接运行时的 ModuleNotFoundError
### 将导入部分替换为：
# -*- coding: utf-8 -*-
"""
Strategies/work_orders.py —— 策略工单管理
职责：管理前端保存的工单配置（本地 JSON 快照）。
"""
import os
import sys
import json

# 动态解决直接运行时的模块导入问题
_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(_current_dir)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core.paths import DATA_DIR