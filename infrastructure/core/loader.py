# -*- coding: utf-8 -*-
"""
core/loader.py —— 数据库操作 + 取数

结构：
  区块 1 · 纯 SQL
    1.1 连接
    1.2 查询
    1.3 写入
    1.4 事务
    1.5 导入

  区块 2 · 取数
    2.1 参数读写
    2.2 User_base 缓存
    2.3 User_daily 装载 / 缓存
    2.4 四级缓存取数
    2.5 运行变更清单

说明：
- DB_CONF 从 config.py 引入
- 原 core/db.py 取消，所有 import 改指向 core.loader
"""

import hashlib
import json
import re
import warnings
from datetime import datetime
from pathlib import Path

import pandas as pd
import pymysql
from sqlalchemy import create_engine, text

from infrastructure.core.config import DB_CONF

warnings.filterwarnings('ignore')


# ============================================================
# 区块 1 · 纯 SQL
# ============================================================

# ── 1.1 连接 ──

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


# ── 1.2 查询 ──

def query(sql, params=None, as_df=False):
    """通用查询。

    - as_df=True  → DataFrame
    - as_df=False → list[tuple]

    params 支持：
      - None
      - tuple / list（单条）
      - list[tuple] / list[list]（多条，executemany）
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


# ── 1.3 写入 ──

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


# ── 1.4 事务 ──

def transaction(func):
    """事务装饰器。"""
    def wrapper(*args, **kwargs):
        conn = get_conn()
        try:
            result = func(conn, *args, **kwargs)
            conn.commit()
            return result
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.close()
    return wrapper


# ── 1.5 导入 ──

def load_upsert_statements(sql_file, table, key_cols):
    text_all = Path(sql_file).read_text(encoding='utf-8')
    text_all = re.sub(r'/\*.*?\*/', '', text_all, flags=re.DOTALL)
    text_all = re.sub(r'--[^\n]*', '', text_all)
    raw = [s.strip() for s in text_all.split(';') if s.strip()]

    upserts = []
    for stmt in raw:
        up = stmt.upper()
        if not up.startswith('INSERT INTO'):
            continue
        if f'`{table}`' not in stmt and table not in stmt:
            continue

        m = re.search(r'INSERT\s+INTO\s+`?\w+`?\s*\(([^)]+)\)', stmt, re.IGNORECASE)
        if m:
            cols = [c.strip().strip('`') for c in m.group(1).split(',')]
        else:
            cols = []

        update_cols = [c for c in cols if c not in key_cols]
        if not update_cols:
            upserts.append(stmt)
            continue

        set_clause = ',\n    '.join(
            f'`{c}` = VALUES(`{c}`)' for c in update_cols
        )
        upserts.append(stmt + f"\nON DUPLICATE KEY UPDATE\n    {set_clause}\n")
    return upserts


def merge_into_mysql(sql_file, table, key_cols):
    stmts = load_upsert_statements(sql_file, table, key_cols)
    conn = get_conn()
    cur = conn.cursor()

    cur.execute(f"SELECT COUNT(*) FROM `{table}`")
    before = cur.fetchone()[0]

    inserted = updated = failed = 0
    for i, stmt in enumerate(stmts, 1):
        try:
            affected = cur.execute(stmt)
            if affected == 1:
                inserted += 1
            elif affected == 2:
                updated += 1
        except Exception as e:
            failed += 1
            print(f'[第{i}条失败] {e}')
        if i % 500 == 0:
            conn.commit()

    conn.commit()
    cur.execute(f"SELECT COUNT(*) FROM `{table}`")
    after = cur.fetchone()[0]
    cur.close()
    conn.close()

    return dict(inserted=inserted, updated=updated, failed=failed,
                before=before, after=after)


def create_and_import(new_table, src_table, sql_file, key_cols):
    return merge_into_mysql(sql_file, new_table, key_cols)


# ============================================================
# 区块 2 · 取数
# ============================================================

# ── 2.1 参数读写 ──

def set_param(profile, group, key, value, dtype='str', descr=None):
    """写参数（append 式，每次 INSERT 一行）。

    profile：每 Task 一个，如 'T1'
    group：保留字段，一般填 Task 名
    key：参数名
    """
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


def get_param(profile, key, group=None):
    """读单个参数的最新值。"""
    if group:
        rows = query("""
            SELECT value_str, value_num, value_date, dtype
            FROM params
            WHERE profile=%s AND group_name=%s AND key_name=%s
            ORDER BY id DESC LIMIT 1
        """, (profile, group, key))
    else:
        rows = query("""
            SELECT value_str, value_num, value_date, dtype
            FROM params
            WHERE profile=%s AND key_name=%s
            ORDER BY id DESC LIMIT 1
        """, (profile, key))
    if not rows:
        raise KeyError(f'params 缺失: {profile}.{key}')
    vs, vn, vd, dt = rows[0]
    return _cast(vs, vn, vd, dt)


def load_params(profile):
    """读一个 profile 下所有参数的最新值。

    每个 key_name 取 id 最大的一行。
    """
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
        out[k] = _cast(vs, vn, vd, dt)
    return out


def _cast(vs, vn, vd, dtype):
    if dtype == 'str':
        if vs is None:
            raise ValueError('dtype=str 但 value_str 为空')
        return vs
    if dtype == 'int':
        if vn is None:
            raise ValueError('dtype=int 但 value_num 为空')
        return int(vn)
    if dtype == 'float':
        if vn is None:
            raise ValueError('dtype=float 但 value_num 为空')
        return float(vn)
    if dtype == 'date':
        if vd is None:
            raise ValueError('dtype=date 但 value_date 为空')
        return vd
    raise ValueError(f'未知 dtype: {dtype}')

# ── 2.2 User_base 缓存 ──

def userbase_load(table, src_sql, params=None, compute=None):
    """查缓存优先：

      1. `table` 有数据        → 直接返回
      2. `table` 空 → 查源表：
           a. 源表有数据 → 写回 `table` → 返回
           b. 源表也空   → 调 compute() 计算 → 写回 `table` → 返回
    """
    n = query(f"SELECT COUNT(*) FROM `{table}`")[0][0]
    if n > 0:
        return query(f"SELECT * FROM `{table}`", as_df=True)

    df = query(src_sql, params, as_df=True)

    if df is None or len(df) == 0:
        if compute is None:
            return None
        df = compute()

    if df is None or len(df) == 0:
        return None
    userbase_save(table, df)
    return df


def userbase_save(table, df):
    """把 DataFrame 写入 `table`（append）。"""
    if df is None or len(df) == 0:
        return 0
    cols = list(df.columns)
    rows = list(df.itertuples(index=False, name=None))
    placeholders = ",".join(["%s"] * len(cols))
    col_str = ",".join(f"`{c}`" for c in cols)
    execute(
        f"INSERT INTO `{table}` ({col_str}) VALUES ({placeholders})",
        rows,
        many=True,
    )
    return len(rows)


def init_userbase(verbose=True):
    """Init —— 读概要 + 日线 → 填充 User_base。"""
    end_day = query("SELECT MAX(日期) FROM `日线`")[0][0]
    if end_day is None:
        raise RuntimeError("日线表为空，无法确定 END 日")

    src_sql = """
        SELECT
            p.pcode AS code,
            p.name  AS name,
            p.总股本 / 1000000 AS share,
            p.总股本 / 1000000 * (
                SELECT d.收盘 FROM `日线` d
                WHERE d.代码 = p.pcode AND d.日期 <= %s
                ORDER BY d.日期 DESC LIMIT 1
            ) AS mkt_cap,
            (
                SELECT d.收盘 FROM `日线` d
                WHERE d.代码 = p.pcode AND d.日期 <= %s
                ORDER BY d.日期 DESC LIMIT 1
            ) AS price
        FROM `概要` p
    """
    df = userbase_load("User_base", src_sql, (end_day, end_day))
    n = len(df) if df is not None else 0
    if verbose:
        print(f"[Init] User_base 行数 = {n}")
    return n


# ── 2.3 User_daily 装载 / 缓存 ──

def load_user_daily(verbose=True):
    """按需装载 User_daily。

    流程：
      1. 读 User_base 的 code 列表
      2. 查 User_daily 有没有数据
         ├─ 有 → 返回
         └─ 没有 → 从源表（日线 JOIN 日均线）装 → 返回
    """
    codes = [r[0] for r in query("SELECT code FROM `User_base`")]
    if not codes:
        if verbose:
            print("[User_daily] User_base 为空，跳过")
        return 0

    n = query("SELECT COUNT(*) FROM `User_daily`")[0][0]
    if n > 0:
        if verbose:
            print(f"[User_daily] 已有 {n} 行，跳过")
        return n

    if verbose:
        print("[User_daily] 开始装载 ...")
    sql = """
        INSERT INTO `User_daily`
            (code, 日期, 日线ID, 开盘, 最高, 最低, 收盘,
             日成交量, 盘后成交量, 日成交额,
             MA5, MA10, MA20, MA40, MA60,
             换手率TR, TA3, TA5)
        SELECT
            d.代码, d.日期, d.日线ID, d.开盘, d.最高, d.最低, d.收盘,
            d.成交量, d.盘后成交量, d.成交额,
            a.MA5, a.MA10, a.MA20, a.MA40, a.MA60,
            a.换手率TR, a.三日换手率, a.五日换手率
        FROM `日线` d
        JOIN `日均线` a ON d.日线ID = a.ID
        JOIN `User_base` u ON d.代码 = u.code
    """
    execute(sql)
    n = query("SELECT COUNT(*) FROM `User_daily`")[0][0]
    if verbose:
        print(f"[User_daily] 装载 {n} 行")
    return n


# ── 2.4 四级缓存取数 ──
# ── 表结构缓存 ──

_TABLE_COLS_CACHE = {}


def _has_column(table, field):
    """表里有没有这个字段（带缓存）。"""
    if table not in _TABLE_COLS_CACHE:
        _TABLE_COLS_CACHE[table] = set(
            r[0] for r in query(f"DESCRIBE `{table}`"))
    return field in _TABLE_COLS_CACHE[table]


def clear_table_cache():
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

    # compute
    if compute is not None:
        df = compute()
        if writeback and df is not None and len(df) > 0:
            for f in fields:
                _writeback_daily(f, df)
        return df

    return None

# ── 2.5 运行变更清单 ──

RUN_ID_DIR = Path(__file__).parent.parent / "data" / "Run_ID"


def gen_run_id():
    """生成 run_id：R_<YYMMDD>_<HHMM>"""
    now = datetime.now()
    return f"R_{now.strftime('%y%m%d_%H%M')}"


def _run_id_path(run_id):
    return RUN_ID_DIR / f"{run_id}.json"


def hash_params(params):
    """给参数字典算 hash。"""
    s = json.dumps(params, sort_keys=True, ensure_ascii=False)
    return hashlib.md5(s.encode()).hexdigest()[:12]


def hash_file(path):
    """对文件内容算 hash。"""
    p = Path(path)
    if not p.exists():
        return None
    content = p.read_text(encoding="utf-8")
    return hashlib.md5(content.encode()).hexdigest()[:12]


def save_run_changes(run_id, changes):
    """写变更清单。"""
    RUN_ID_DIR.mkdir(parents=True, exist_ok=True)
    with open(_run_id_path(run_id), "w", encoding="utf-8") as f:
        json.dump(changes, f, ensure_ascii=False, indent=2)

def load_last_run_changes(exclude_run_id=None):
    """读上一次的变更清单（排除 _stats 文件）。"""
    if not RUN_ID_DIR.exists():
        return None
    files = sorted(RUN_ID_DIR.glob("R_*.json"))
    files = [f for f in files if not f.stem.endswith("_stats")]
    if exclude_run_id:
        files = [f for f in files if f.stem != exclude_run_id]
    if not files:
        return None
    with open(files[-1], "r", encoding="utf-8") as f:
        return json.load(f)

def params_changed(task_name, last_changes, cur_snap):
    """判断某 Task 是否变化（params hash + strategy hash）。

    True = 变了（要跑）。
    """
    if last_changes is None:
        return True
    last = (last_changes.get("任务hash") or {}).get(task_name, {})
    cur  = (cur_snap.get("任务hash") or {}).get(task_name, {})
    return last != cur
    
# ── 2.6 统计 ──

def _class_cols(df):
    """分类字段：_Eva / _type 结尾，或 GE_t* / Eva_* 开头。"""
    cols = []
    for c in df.columns:
        if (c.endswith(("_Eva", "_type"))
                or c.startswith("GE_t")
                or c.startswith("Eva_")):
            cols.append(c)
    return cols

def _dist(series):
    """单字段分布。"""
    vc = series.value_counts(dropna=False)
    return {str(k): int(v) for k, v in vc.items()}


def _cross(df, col_a, col_b):
    """交叉分布：col_a × col_b。"""
    sub = df[[col_a, col_b]].copy()
    sub[col_a] = sub[col_a].fillna("None")
    sub[col_b] = sub[col_b].fillna("None")
    out = {}
    for a_val, g in sub.groupby(col_a):
        out[str(a_val)] = _dist(g[col_b])
    return out


def run_stats(ctx):
    """统计当前 User_base 的分布，落 data/Run_ID/<run_id>_stats.json。"""
    df = query("SELECT * FROM `User_base`", as_df=True)
    run_id = ctx.get("run_id", "unknown")
    print(f"[stats] User_base {len(df)} 行")

    class_cols = _class_cols(df)
    print(f"[stats] 分类字段 {len(class_cols)} 个: {class_cols}")

    out = {
        "run_id": run_id,
        "时间": (ctx.get("cur_snapshot") or {}).get("时间"),
        "总数": len(df),
        "单字段分布": {},
        "交叉分布": {},
    }

    # ① 单字段分布
    for c in class_cols:
        out["单字段分布"][c] = _dist(df[c])

    # ② 交叉分布：各分类字段 × 所有 GE_t* 收益字段
    ge_cols = [c for c in df.columns if c.startswith("GE_t")]
    for ge in ge_cols:
        for c in class_cols:
            if c == ge:
                continue
            out["交叉分布"][f"{c} × {ge}"] = _cross(df, c, ge)

    # ③ 落盘
    RUN_ID_DIR.mkdir(parents=True, exist_ok=True)
    path = RUN_ID_DIR / f"{run_id}_stats.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=2)
    print(f"[stats] 落盘 {path}")

    return out