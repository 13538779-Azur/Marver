# -*- coding: utf-8 -*-
"""core/paths.py —— 路径常量（全项目唯一）"""
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CORE_DIR = os.path.join(BASE_DIR, 'core')
DOCS_DIR = os.path.join(BASE_DIR, 'docs')
DATA_DIR = os.path.join(BASE_DIR, 'data')

# 双轨目录规范
DATA_RUNS    = os.path.join(DATA_DIR, 'runs')     # 正式档案
OUTPUT_DIR   = os.path.join(DATA_DIR, 'output')   # 临时中间结果
DATA_QLIB_BIN= os.path.join(DATA_DIR, 'qlib_bin')
DATA_QLIB_CSV= os.path.join(DATA_DIR, 'qlib_csv')

# 常用文件
NAMED_RULES_CSV = os.path.join(DOCS_DIR, '命名规则表.csv')

SNIPPETS_DIR = os.path.join(DATA_DIR, 'snippets')  # 代码自动备份
