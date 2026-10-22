# -*- coding: utf-8 -*-
"""core/db_io.py —— 数据底座（唯一碰 MySQL 的地方）
职责：
  1. 建立连接、执行纯 SQL（查询、写入、更新）。
  2. 参数读写（params 表的存取）。
  3. 宽表结果更新。
严禁：在文件内写业务调度逻辑、不包含文件读写。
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
        elif isinstance(params, (list, tuple)) and len(params) > 0 \
                and isinstance(params[0], (list, tuple)):
            cur.executemany(sql, params)
        else:
            cur.execute(sql, params)
        rows = cur.fetchall()
        cols = [d[0] for d in cur.description] if cur.description else []
        cur.close()
        if as_df:
            return pd.DataFrame(rows, columns=cols)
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

def set_param(profile, group, key, value, dtype='str', descr=None):
    """写参数（追加式，每次 INSERT 一行）。"""
    if dtype == 'str':
        vs, vn, vd = value, None, None
    elif dtype == 'int':
        vs, vn, vd = None, int(value), None
    elif dtype == 'float':
        vs, vn, vd = None, float(value), None
    elif dtype == 'date':
        vs, vn, vd = None, None, value
    else:
        raise ValueError(f'未知 dtype: {dtype}')

    execute("""
        INSERT INTO params
            (profile, group_name, key_name,
             value_str, value_num, value_date, dtype, descr)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
    """, (profile, group, key, vs, vn, vd, dtype, descr))

def load_params(profile):
    """读一个 profile 下所有参数的最新值。"""
    rows = query("""
        SELECT p.key_name, p.value_str, p.value_num, p.value_date, p.dtype
        FROM params p
        JOIN (
            SELECT key_name, MAX(id) AS max_id
            FROM params
            WHERE profile=%s
            GROUP BY key_name
        ) t ON p.id = t.max_id
    """, (profile,))
    
    out = {}
    for k, vs, vn, vd, dt in rows:
        if dt == 'str': out[k] = vs
        elif dt == 'int': out[k] = int(vn) if vn is not None else None
        elif dt == 'float': out[k] = round(float(vn), 2) if vn is not None else None
        elif dt == 'date': out[k] = vd
    return out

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
            merged = merged.merge(ctx[f], on="code", how="outer")
        return merged

    # ② User_base
    if all(_has_column("User_base", f) for f in fields):
        cols = ", ".join(f"`{f}`" for f in fields)
        sql = f"SELECT code, {cols} FROM `User_base` WHERE 1=1"
        params = []
        if codes:
            ph = ",".join(["%s"] * len(codes))
            sql += f" AND code IN ({ph})"
            params += list(codes)
        not_null = " OR ".join(f"`{f}` IS NOT NULL" for f in fields)
        sql += f" AND ({not_null})"
        df = query(sql, params or None, as_df=True)
        if len(df) > 0 and (codes is None or len(df) == len(codes)):
            return df

    # ③ User_daily
    if all(_has_column("User_daily", f) for f in fields):
        cols = ", ".join(f"`{f}`" for f in fields)
        sql = f"SELECT code, 日期, {cols} FROM `User_daily` WHERE 1=1"
        params = []
        if codes:
            ph = ",".join(["%s"] * len(codes))
            sql += f" AND code IN ({ph})"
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

def set_params_batch(profile, group, params_dict):
    """批量写入参数（大幅提升速度），并根据值的类型自动判断 dtype"""
    if not params_dict:
        return
        
    sql = """
        INSERT INTO params (profile, group_name, key_name, value_str, value_num, value_date, dtype)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
    """
    rows = []
    for k, v in params_dict.items():
        # 清洗类型
        if v is None or v == "" or v == "None":
            rows.append((profile, group, k, "None", None, None, 'str'))
        elif isinstance(v, bool):
            rows.append((profile, group, k, None, int(v), None, 'int'))
        else:
            # 尝试把字符串转成 float
            try:
                fv = float(v)
                if fv.is_integer() and '.' not in str(v):
                    rows.append((profile, group, k, None, int(fv), None, 'int'))
                else:
                    # 统一保留 2 位小数
                    rows.append((profile, group, k, None, round(fv, 2), None, 'float'))
            except (ValueError, TypeError):
                # 确实不是数字，存为字符串
                rows.append((profile, group, k, str(v), None, None, 'str'))
                
    execute(sql, rows, many=True)

