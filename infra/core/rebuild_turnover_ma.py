# -*- coding: utf-8 -*-
"""core/temp.py —— 自 loader.py 剥离的业务函数（备查，调用方迁移完成后删除本文件）

剥离原则（需求③）：哪个业务在调用，就剥离给谁。
- 宽表四件（prepare_table / write_to_userbase / _writeback_daily / get_field）
    → 唯一调用者 sample_process
- 参数四件（ensure_param_columns / load_params / set_param / set_params_batch）
    → 唯一调用者 api_gateway + params_control
- 案例池三件（add_case_stock / list_case_stocks / remove_case_stock）
    → 唯一调用者 api_gateway

本文件可 import、可运行，仅为迁移期的搬运底稿。
"""
import math

import pandas as pd

from Infra.core.loader import query, execute, _has_column

# ── 原 TABLES 字典（全库零引用，判死留档；"⚠️盘中分笔全空"备注待并入 Name_Mapping.md）──
TABLES = {
    '概要': '股票基础档案',
    '日线': '日线行情',
    '交易日': '交易日历',
    '日均线': '均线数据',
    '日线天数': '各种间隔天数指标',
    '交易明细': '盘中分笔交易分析（⚠️ 全空，暂不使用）',
    'params': '参数表',
    'strategy': '策略表',
    'wh0916': '策略元信息表',
    'Basic_Pick基础选股': '基础选股结果表',
}


# ═══ 宽表读写（原 loader 第 4 节 + 四级缓存）═══
def prepare_table(manifest_outputs, table="User_base"):
    """按 manifest 声明，确保表有这些列（幂等）。"""
    cols = [r[0] for r in query(f"DESCRIBE `{table}`")]
    for out in manifest_outputs:
        f = out["field"]
        if f not in cols:
            execute(f"ALTER TABLE `{table}` ADD COLUMN `{f}` {out['dtype']} NULL")


def write_to_userbase(df, outs, table="User_base"):
    """统一写库。 df: 必须包含 code 列。 outs: 要写的列名列表。"""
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
              src_sql=None, src_params=None, compute=None, writeback=True):
    """四级缓存取数（支持多字段）。
    顺序：① ctx（内存）② User_base（一股一行）③ User_daily（一股多行）④ 源表
    都没有 → compute() 算 → 写回 ③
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


# ═══ 参数读写（原 loader 宽表模式节）═══
def ensure_param_columns(params_dict):
    """自动检查参数表结构，不存在的参数列按 Schema 图纸自动 ALTER TABLE 追加"""
    desc = query("DESCRIBE params")
    existing_cols = {r[0] for r in desc}
    reserved = {"id", "profile", "group_name", "run_id", "updated_at"}
    for k, v in params_dict.items():
        if k in existing_cols or k in reserved:
            continue
        from Infra.support.param_schema import get_db_type
        col_type = 'TEXT' if v is not None and isinstance(v, str) and len(v) > 50 else get_db_type(k, v)
        sql = f"ALTER TABLE params ADD COLUMN `{k}` {col_type} NULL"
        execute(sql)
        print(f"  [DB] 自动追加参数列: {k} ({col_type})")


def load_params(profile):
    """读取最新一版参数（宽表模式）"""
    rows = query("SELECT * FROM params WHERE profile = %s ORDER BY id DESC LIMIT 1",
                 (profile,), as_df=True)
    if rows is None or len(rows) == 0:
        return {}
    res = rows.iloc[0].to_dict()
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
        # 拦截空字符串，统一转为 None (即数据库的 NULL)
        if v == "" or v == "None" or v is None:
            insert_data[k] = None
        elif isinstance(v, bool):
            insert_data[k] = int(v)
        elif isinstance(v, (int, float)):
            insert_data[k] = v
        elif isinstance(v, str) and v.replace('.', '', 1).replace('-', '', 1).isdigit():
            insert_data[k] = float(v)
        else:
            insert_data[k] = str(v)
    cols = list(insert_data.keys())
    vals = list(insert_data.values())
    col_str = ", ".join([f"`{c}`" for c in cols])
    placeholders = ", ".join(["%s"] * len(cols))
    sql = f"INSERT INTO params ({col_str}) VALUES ({placeholders})"
    execute(sql, tuple(vals))


# ═══ 案例池（原 loader 第 7 节）═══
def add_case_stock(code, name, tag="default", note=""):
    """添加案例股票（如果已存在则更新备注和名称）"""
    sql = """INSERT INTO case_stocks (code, name, tag, note)
             VALUES (%s, %s, %s, %s)
             ON DUPLICATE KEY UPDATE name=VALUES(name), note=VALUES(note)"""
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
    
    