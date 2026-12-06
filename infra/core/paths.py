# -*- coding: utf-8 -*-
"""core/paths.py —— 路径常量（全项目唯一）

role: 全项目唯一路径常量表：BASE / CORE / DOCS / DATA 及各子目录
not_do: 不做业务写盘、不做路径解析（仅在 import 时确保 rebuild 目录存在）
surface: BASE_DIR / CORE_DIR / DOCS_DIR / DATA_DIR；REBUILD_DIR / TRACK_DIR / ERR_FILE / PROBLEM_FILE / RUNTIME_FILE / REGISTRY_FILE / NAMING_FILE / HASHES_FILE / DATA_RUNS / OUTPUT_DIR；NAMED_RULES_CSV / SNIPPETS_DIR
debt: import 时 makedirs 是副作用；与 store_domains 的目录常量并存，同一件事两处定义
"""
import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CORE_DIR = os.path.join(BASE_DIR, 'core')
DOCS_DIR = os.path.join(BASE_DIR, 'docs')
DATA_DIR = os.path.join(BASE_DIR, 'data')

# 🌟 统一记录区：构建态(rebuild) + 运行台账(run_track 并入, 20261206)
REBUILD_DIR = os.path.join(DATA_DIR, 'rebuild')
TRACK_DIR   = REBUILD_DIR                       # 台账目录 = rebuild（唯一入口）
ERR_FILE     = os.path.join(TRACK_DIR, 'error.jsonl')
PROBLEM_FILE = os.path.join(TRACK_DIR, 'frontend_problem.json')
RUNTIME_FILE = os.path.join(TRACK_DIR, 'runtime.json')
REGISTRY_FILE = os.path.join(REBUILD_DIR, 'registry.json')
NAMING_FILE   = os.path.join(REBUILD_DIR, 'naming.json')
HASHES_FILE   = os.path.join(REBUILD_DIR, 'hashes.json')
os.makedirs(REBUILD_DIR, exist_ok=True)

# 双轨目录规范
DATA_RUNS    = os.path.join(DATA_DIR, 'runs')     # 正式档案
OUTPUT_DIR   = os.path.join(DATA_DIR, 'output')   # 临时中间结果
DATA_QLIB_BIN= os.path.join(DATA_DIR, 'qlib_bin')
DATA_QLIB_CSV= os.path.join(DATA_DIR, 'qlib_csv')

# 常用文件
NAMED_RULES_CSV = os.path.join(DOCS_DIR, '命名规则表.csv')

SNIPPETS_DIR = os.path.join(DATA_DIR, 'snippets')  # 代码自动备份