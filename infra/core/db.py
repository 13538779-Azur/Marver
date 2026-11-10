# -*- coding: utf-8 -*-
"""core/db.py —— 数据底座（全局唯一读写 MySQL 的地方）

职责：
1. 建立连接、执行纯 SQL（查询、写入、更新）。
2. 表结构缓存（通用能力）。

严禁（安全锁三条）：
1. 本文件不出现任何业务表名、业务读写策略（业务函数已剥离至同目录 temp.py 备查，
   调用方迁移完成后 temp.py 删除）。
2. 零转置：按【原表】的数据格式读写。读——返回原样；写——调用方给什么写什么。
   任何格式转换（含日期）由调用方经 support 标准插件在入库前完成，loader 不做。
3. 写权限锁（另行实现）：源表 5 张仅 sync/fetch/patch 可写，其余调用者只读；
   业务最高写权限止于用户表。

契约：
1. query 对二维参数的自动识别仅为兼容，业务批量写入必须显式 many=True。
2. as_df=True 返回 DataFrame（列类型 = MySQL 驱动原生返回，不做转换）；
   as_df=False 返回 list[tuple]，透传原生 datetime.date。
3. 业务时序计算优先使用【日线ID】，date 仅作日期标签。
"""

import warnings
import inspect
import re
import pandas as pd
import pymysql
from sqlalchemy import create_engine
import json
warnings.filterwarnings('ignore')
from infra.contracts.name_mapping import translate_df_columns

# ============================================================
# 数据库配置
# ============================================================
DB_CONF = dict(
    host='127.0.0.1',
    port=3306,
    user='root',
    password='123456/a',
    database='my_db',
    charset='utf8mb4',
    cursorclass=pymysql.cursors.DictCursor
)

# ── 1. 连接池 ──
DB_URI = (
    f"mysql+pymysql://{DB_CONF['user']}:"
    f"{DB_CONF['password'].replace('/', '%2F')}"
    f"@{DB_CONF['host']}:{DB_CONF['port']}/{DB_CONF['database']}"
    f"?charset={DB_CONF['charset']}"
)

_ENGINE = None


def get_engine():
    """返回 SQLAlchemy engine（单例）。"""
    global _ENGINE
    if _ENGINE is None:
        _ENGINE = create_engine(DB_URI, pool_pre_ping=True, pool_recycle=3600)
    return _ENGINE


def get_conn():
    """建立原生 pymysql 连接。"""
    return pymysql.connect(**DB_CONF)


def get_cursor(conn):
    """从连接拿一个游标。"""
    return conn.cursor()


# ── 2. 通用查询与执行（纯透传，零转置）──
def query(sql, params=None, as_df=False):
    """通用查询。
    - as_df=True  → DataFrame（自动将中文列名翻译为英文，列类型保持原生）
    - as_df=False → list[tuple]（透传原生 datetime.date）
    """
    conn = get_conn()
    try:
        cur = conn.cursor()
        if params is None:
            cur.execute(sql)
        elif params and isinstance(params[0], (list, tuple)):
            cur.executemany(sql, params)
        else:
            cur.execute(sql, params)
        rows = cur.fetchall()
        cols = [d[0] for d in cur.description] if cur.description else []
        cur.close()
        if as_df:
            df = pd.DataFrame(rows, columns=cols)
            return translate_df_columns(df)  # 自动将中文列名转为标准英文字段
        return rows
    finally:
        conn.close()


PROTECTED_TABLES = ["User_daily", "交易日", "交易明细", "日均线", "日线", "概要"]
WRITE_WHITELIST = ["sync.py", "fetch_daily.py", "patch_user_daily.py"]

def _check_write_permission(sql: str):
    """防呆拦截：检查是否有权限写入受保护的源表"""
    sql_upper = sql.upper().strip()
    
    # 1. 不是写操作，放行
    if not any(sql_upper.startswith(kw) for kw in ["INSERT", "UPDATE", "DELETE", "REPLACE", "ALTER", "DROP"]):
        return
        
    # 2. 检查是否触碰了受保护的 6 张表（精准匹配表名边界）
    touched_tables = []
    for table in PROTECTED_TABLES:
        # 匹配 UPDATE `表` 或 UPDATE 表 或 INSERT INTO 表 等
        if re.search(rf"(UPDATE|INSERT\s+INTO|DELETE\s+FROM|REPLACE\s+INTO|ALTER\s+TABLE|DROP\s+TABLE)\s+`?{table}`?", sql, re.IGNORECASE):
            touched_tables.append(table)
            
    if not touched_tables:
        return  # 没碰源表，放行
        
    # 3. 获取调用者并检查白名单
    caller_file = inspect.stack()[2].filename
    if not any(wl in caller_file for wl in WRITE_WHITELIST):
        raise PermissionError(
            f"🚫 防呆拦截：您的代码({caller_file})无权修改源表 {touched_tables}！\n"
            f"只有 {WRITE_WHITELIST} 具备写权限。"
        )

def execute(sql, params=None, many=False):
    """通用写入 / 更新。调用方负责入库前完成全部转置。"""
    # 核心：执行前先过安检
    _check_write_permission(sql)
    
    conn = get_conn()
    try:
        cur = conn.cursor()
        if many:
            cur.executemany(sql, params)
        else:
            cur.execute(sql, params or ())
        conn.commit()
        return cur.rowcount
    except Exception:
        conn.rollback()
        raise
    finally:
        cur.close()
        conn.close()


# ── 3. 表结构缓存（通用能力）──
_TABLE_COLS_CACHE = {}


def _has_column(table, field):
    """表里有没有这个字段（带缓存）。"""
    if table not in _TABLE_COLS_CACHE:
        _TABLE_COLS_CACHE[table] = set(
            r[0] for r in query(f"DESCRIBE `{table}`"))
    return field in _TABLE_COLS_CACHE[table]


def clear_table_cache():
    """清理表结构缓存。"""
    _TABLE_COLS_CACHE.clear()

def _sanitize_json_floats(obj, precision=2):
    """递归清洗 JSON 对象中的浮点数，确保入库精度。"""
    if isinstance(obj, float):
        return round(obj, precision)
    elif isinstance(obj, dict):
        return {k: _sanitize_json_floats(v, precision) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_sanitize_json_floats(e, precision) for e in obj]
    return obj

def save_module_config(module: str, def_version: str, payload: dict, description: str = ""):
    """
    唯一负责模块配置入库的底层方法。
    自动完成：
    1. JSON 浮点数精度清洗（默认保留2位）
    2. json.dumps 序列化
    3. REPLACE INTO 写入
    """
    # 1. 精度清洗（内存中的数据在这里被彻底净化）
    clean_payload = _sanitize_json_floats(payload, precision=2)
    
    # 2. 序列化
    payload_json = json.dumps(clean_payload, ensure_ascii=False)
    
    # 3. 执行 SQL
    sql = "REPLACE INTO module_config (module, def_version, payload, description) VALUES (%s, %s, %s, %s)"
    execute(sql, (module, def_version, payload_json, description))
    
    # 4. 返回洗干净的数据，供上层直接使用
    return clean_payload