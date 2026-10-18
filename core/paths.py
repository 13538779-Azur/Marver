# -*- coding: utf-8 -*-
"""
core/paths.py —— 路径常量（全项目唯一）

边界（见 Architecture.md 第九节）：
    本文件只做一件事 —— 定义路径常量，不含任何逻辑。
"""

import os

# ============================================================
# 项目根
# ============================================================
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ============================================================
# 一级子目录
# ============================================================
CORE_DIR    = os.path.join(BASE_DIR, 'core')
DOCS_DIR    = os.path.join(BASE_DIR, 'docs')
RESULTS_DIR = os.path.join(BASE_DIR, 'results')
ASSETS_DIR  = os.path.join(BASE_DIR, 'assets')
RAW_DIR     = os.path.join(BASE_DIR, 'raw')
CONFIG_DIR  = os.path.join(BASE_DIR, 'config')     # 用户可改配置（bundle 外）
DATA_DIR    = os.path.join(BASE_DIR, 'data')       # 用户数据（bundle 外）
STEPS_DIR   = os.path.join(BASE_DIR, 'steps')

# ============================================================
# 二级子目录
# ============================================================
UI_DIR         = os.path.join(CORE_DIR, 'ui')
ICON_DIR       = os.path.join(ASSETS_DIR, 'ICON_Menu')
DATA_RESULTS   = os.path.join(DATA_DIR, 'results')
DATA_LOGS      = os.path.join(DATA_DIR, 'logs')

# ============================================================
# 常用文件
# ============================================================
NAMED_RULES_CSV  = os.path.join(DOCS_DIR, '命名规则表.csv')
BASIC_RULES_CSV  = os.path.join(DOCS_DIR, '0-basic-计算原则.csv')
PARAMS_JSON      = os.path.join(CONFIG_DIR, 'params.json')
DB_JSON          = os.path.join(CONFIG_DIR, 'db.json')