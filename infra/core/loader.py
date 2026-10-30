# -*- coding: utf-8 -*-
"""core/loader.py 原db_io.py改名 
—— 数据底座（全局唯一读写 MySQL 的地方）
职责：
  1. 建立连接、执行纯 SQL（查询、写入、更新）。
  2. 参数读写（params 表的存取）。
  3. 宽表结果更新。
严禁：在文件内写业务调度逻辑、不包含文件读写。
# 编码规则&日期契约
# 1. query 内部自动识别二维参数仅做兼容，业务批量写入【禁止依赖此自动猜测逻辑】
# 2. 业务表(params / user_base / user_daily)批量写入唯一正规入口：db_io.execute(..., many=True)，由调用方显式声明many=True
# 3. 源数据5张事实表：稳定优先，不在底层擅自改变驱动返回对象类型；时间类型适配放在业务调用层
# 日期契约
# 1.业务时序计算、K线回溯优先使用【日线ID】，date仅作为日期标签，不用于时间偏移运算。
# 2.as_df=False返回元组：透传原生 datetime.date，供交易日历、run_id时间戳直接格式化使用；
#   若需要与pandas datetime64[ns]做比较，由调用方自行转为pd.Timestamp。
# 3.as_df=True返回DataFrame：日期列统一为datetime64[ns]，为pandas运算场景服务。

"""


# ============================================================
# 原 config.py 合并至此 (数据库配置与表名)
# ============================================================
DB_CONF = dict(
    host     = '127.0.0.1',
    port     = 3306,
    user     = 'root',
    password = '123456/a',
    database = 'my_db',
    charset  = 'utf8mb4',
)

TABLES = {
    '概要'     : '股票基础档案',
    '日线'     : '日线行情',
    '交易日'   : '交易日历',
    '日均线'   : '均线数据',
    '日线天数' : '各种间隔天数指标',
    '交易明细' : '盘中分笔交易分析（⚠️ 全空，暂不使用）',
    'params'   : '参数表',
    'strategy' : '策略表',
    'wh0916'   : '策略元信息表',
    'Basic_Pick基础选股' : '基础选股结果表',
}


import json
from Infra.support.param_schema import get_db_type
import warnings
import pandas as pd
import pymysql
from sqlalchemy import create_engine

warnings.filterwarnings('ignore')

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

# ── 2. 通用查询与执行 ──

def query(sql, params=None, as_df=False):
    """通用查询。
    - as_df=True  → DataFrame
    - as_df=False → list[tuple]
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
            for c in df.columns:
                if c == "日期" or "日期" in c or str(c).lower() == "date":
                    df[c] = pd.to_datetime(df[c])
            return df
        return rows
    finally:
        conn.close()

def execute(sql, params=None, many=False):
    """通用写入 / 更新。"""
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

# ── 3. 参数读写 (params 表) ──

    execute("""
        INSERT INTO params
            (profile, group_name, key_name,
             value_str, value_num, value_date, dtype, descr)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """, (profile, group, key, vs, vn, vd, dtype, descr))

# ── 4. 宽表更新 ──

def prepare_table(manifest_outputs, table="User_base"):
    """按 manifest 声明，确保表有这些列（幂等）。"""
    cols = [r[0] for r in query(f"DESCRIBE `{table}`")]
    for out in manifest_outputs:
        f = out["field"]
        if f not in cols:
            execute(f"ALTER TABLE `{table}` ADD COLUMN `{f}` {out['dtype']} NULL")

def write_to_userbase(df, outs, table="User_base"):
    """统一写库。
    df: 必须包含 code 列。
    outs: 要写的列名列表。
    """
    if not outs or df is None or len(df) == 0:
        return 0

    set_clause = ", ".join(f"`{f}`=%s" for f in outs)
    rows = []
    for tup in df[outs + ["code"]].itertuples(index=False, name=None):
        rows.append(tuple(None if pd.isna(v) else v for v in tup))

    execute(
        f"UPDATE `{table}` SET {set_clause} WHERE code=%s",
        rows,
        many=True,
    )
    return len(rows)

# ── 5. 四级缓存取数与自动兜底回写 ──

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

def _writeback_daily(field, df):
    """写回 User_daily。df 需含 code, 日期, field。"""
    if "code" not in df.columns or "日期" not in df.columns:
        return 0
    if field not in df.columns:
        return 0
    rows = list(df[["code", "日期", field]].itertuples(index=False, name=None))
    rows = [tuple(None if pd.isna(v) else v for v in r) for r in rows]
    execute(
        f"UPDATE `User_daily` SET `{field}`=%s WHERE code=%s AND 日期=%s",
        [(r[2], r[0], r[1]) for r in rows],
        many=True,
    )
    return len(rows)


def get_field(ctx, fields, codes=None, start=None, end=None,
              src_sql=None, src_params=None, compute=None,
              writeback=True):
    """四级缓存取数（支持多字段）。

    顺序：
      ① ctx（内存）
      ② User_base（一股一行）
      ③ User_daily（一股多行）
      ④ 源表 src_sql
          没有 → compute() 算 → 写回 ③
    """
    if isinstance(fields, str):
        fields = [fields]

    # ① ctx
    if all(f in ctx for f in fields):
        merged = ctx[fields[0]]
        for f in fields[1:]:
            merged = merged.merge(ctx[f], on="代码", how="outer")
        return merged

    # ② User_base
    if all(_has_column("User_base", f) for f in fields):
        cols = ", ".join(f"`{f}`" for f in fields)
        sql = f"SELECT 代码, {cols} FROM `User_base` WHERE 1=1"
        params = []
        if codes:
            ph = ",".join(["%s"] * len(codes))
            sql += f" AND 代码 IN ({ph})"
            params += list(codes)
        not_null = " OR ".join(f"`{f}` IS NOT NULL" for f in fields)
        sql += f" AND ({not_null})"
        df = query(sql, params or None, as_df=True)
        if len(df) > 0 and (codes is None or len(df) == len(codes)):
            return df

    # ③ User_daily
    if all(_has_column("User_daily", f) for f in fields):
        cols = ", ".join(f"`{f}`" for f in fields)
        sql = f"SELECT 代码, 日期, {cols} FROM `User_daily` WHERE 1=1"
        params = []
        if codes:
            ph = ",".join(["%s"] * len(codes))
            sql += f" AND 代码 IN ({ph})"
            params += list(codes)
        if start:
            sql += " AND 日期 >= %s"
            params.append(start)
        if end:
            sql += " AND 日期 <= %s"
            params.append(end)
        not_null = " OR ".join(f"`{f}` IS NOT NULL" for f in fields)
        sql += f" AND ({not_null})"
        df = query(sql, params or None, as_df=True)
        if len(df) > 0:
            return df

    # ④ 源表
    if src_sql:
        df = query(src_sql, src_params, as_df=True)
        if len(df) > 0:
            return df

    # compute 兜底与回写
    if compute is not None:
        df = compute()
        if writeback and df is not None and len(df) > 0:
            for f in fields:
                _writeback_daily(f, df)
        return df

    return None


# ── 7. 案例池管理 (case_stocks) ──

def add_case_stock(code, name, tag="default", note=""):
    """添加案例股票（如果已存在则更新备注和名称）"""
    sql = """
        INSERT INTO case_stocks (code, name, tag, note)
        VALUES (%s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE name=VALUES(name), note=VALUES(note)
    """
    return execute(sql, (code, name, tag, note))

def list_case_stocks(tag=None):
    """获取案例列表（可按 tag 过滤）"""
    if tag:
        sql = "SELECT code, name, tag, note, created_at FROM case_stocks WHERE tag = %s ORDER BY id DESC"
        return query(sql, (tag,), as_df=True)
    else:
        sql = "SELECT code, name, tag, note, created_at FROM case_stocks ORDER BY id DESC"
        return query(sql, as_df=True)

def remove_case_stock(code, tag="default"):
    """从案例池中移除某只股票"""
    sql = "DELETE FROM case_stocks WHERE code = %s AND tag = %s"
    return execute(sql, (code, tag))


# ============================================================
# 参数读写 (宽表模式：一行一个版本，自动扩列)
# ============================================================

def ensure_param_columns(params_dict):
    """核心机制：自动检查参数表结构，遇到不存在的参数列则根据 Schema 图纸自动 ALTER TABLE 追加"""
    desc = query("DESCRIBE params")
    existing_cols = {r[0] for r in desc}
    reserved = {"id", "profile", "group_name", "run_id", "updated_at"}
    
    for k, v in params_dict.items():
        if k in existing_cols or k in reserved:
            continue
            
        # 从 param_schema.py 获取物理类型，如果没登记则根据当前值的类型兜底推断
        col_type = 'TEXT' if v is not None and isinstance(v, str) and len(v) > 50 else get_db_type(k, v)
        
        # 动态加列
        sql = f"ALTER TABLE params ADD COLUMN `{k}` {col_type} NULL"
        execute(sql)
        print(f"  [DB] 自动追加参数列: {k} ({col_type})")


def load_params(profile):
    """读取最新一版参数（宽表模式）"""
    rows = query("SELECT * FROM params WHERE profile = %s ORDER BY id DESC LIMIT 1", (profile,), as_df=True)
    if rows is None or len(rows) == 0:
        return {}
    
    res = rows.iloc[0].to_dict()
    import math
    clean_res = {}
    for k, v in res.items():
        if k in ["id", "profile", "group_name", "run_id", "updated_at"]:
            continue
        if v is None or (isinstance(v, float) and math.isnan(v)):
            continue
        clean_res[k] = v
    return clean_res


def set_param(profile, group, key, value, dtype='str', descr=None):
    """单参数兼容写入"""
    set_params_batch(profile, group, {key: value})


def set_params_batch(profile, group, params_dict, run_id=None):
    """批量保存参数（宽表插入一行）"""
    if not params_dict:
        return
        
    # 1. 自动扩列
    ensure_param_columns(params_dict)
    
    # 2. 组装插入数据
    insert_data = {"profile": profile, "group_name": group, "run_id": run_id or ""}
    for k, v in params_dict.items():
        # 🚨 核心修复：拦截空字符串，统一转为 None (即数据库的 NULL)
        if v == "" or v == "None" or v is None:
            insert_data[k] = None
        elif isinstance(v, bool):
            insert_data[k] = int(v)
        elif isinstance(v, (int, float)):
            insert_data[k] = v
        elif isinstance(v, str) and v.replace('.', '', 1).replace('-', '', 1).isdigit():
            # 数字字符串强转浮点
            insert_data[k] = float(v)
        else:
            insert_data[k] = str(v)
            
    cols = list(insert_data.keys())
    vals = list(insert_data.values())
    col_str = ", ".join([f"`{c}`" for c in cols])
    placeholders = ", ".join(["%s"] * len(cols))
    
    sql = f"INSERT INTO params ({col_str}) VALUES ({placeholders})"
    execute(sql, tuple(vals))
