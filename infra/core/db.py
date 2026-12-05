# -*- coding: utf-8 -*-
"""core/db.py —— 数据底座（全局唯一读写 MySQL 的地方）

role: 全仓唯一读写 MySQL 的地方：连接、纯 SQL 执行、异常分类
not_do: 不写死表名与列名（表名由二传手的 context 传入）、不转置、不做权限与数据转换、不管 date 格式
surface: get_conn / get_cursor；query(sql, params, as_df)；execute(sql, params, many)；DBDataError / DBIOError
debt: query 对二维参数的自动识别只是兼容，批量写必须显式 many=True，全靠人守

职责：
1. 建立连接、执行纯 SQL（查询、写入、更新）。
2. 异常分类：数据异常（DBDataError）与读写异常（DBIOError）。

严禁：
1. 不出现任何业务表名、业务读写策略。
2. 零转置：按【原表】格式读写。读——原样返回；写——调用方给什么写什么。
   date 的格式与转换由调用方负责（当前唯一真实写入点为 sync_data）。
3. 不做权限判断、不做数据转换、不做单表定制封装。

契约：
1. query 对二维参数的自动识别仅为兼容，业务批量写入必须显式 many=True。
2. as_df=True 返回 DataFrame（列类型 = MySQL 驱动原生返回）；
   as_df=False 返回 list[tuple]，透传原生 datetime.date。
3. 业务时序计算优先使用【日线ID】，date 仅作日期标签。
"""

import pandas as pd
import pymysql


# ============================================================
# 异常
# ============================================================
class DBError(Exception):
    """数据库异常基类。"""
    def __init__(self, msg, sql=None, params=None, orig=None):
        super().__init__(msg)
        self.sql = sql
        self.params = params
        self.orig = orig


class DBDataError(DBError):
    """数据异常：溢出、超长、约束冲突等（SQLSTATE 22xxx / 23xxx）。"""


class DBIOError(DBError):
    """读写异常：连接失败、表不存在、语法错误等。"""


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


# ── 1. 连接 ──
def get_conn():
    """建立原生 pymysql 连接。"""
    return pymysql.connect(**DB_CONF)


def get_cursor(conn):
    """从连接拿一个游标。"""
    return conn.cursor()


def _wrap(exc, sql, params):
    """按异常类型分类包装。"""
    if isinstance(exc, (pymysql.err.DataError, pymysql.err.IntegrityError)):
        return DBDataError(f"数据异常: {exc}", sql=sql, params=params, orig=exc)
    return DBIOError(f"读写异常: {exc}", sql=sql, params=params, orig=exc)


# ── 2. 通用查询与执行（纯透传，零转置）──
def query(sql, params=None, as_df=False):
    """通用查询。
    - as_df=True  → DataFrame
    - as_df=False → list[tuple]
    """
    try:
        conn = get_conn()
    except pymysql.err.MySQLError as e:
        raise _wrap(e, sql, params) from e

    try:
        cur = conn.cursor()
        try:
            if params is None:
                cur.execute(sql)
            elif params and isinstance(params[0], (list, tuple)):
                cur.executemany(sql, params)
            else:
                cur.execute(sql, params)
            rows = cur.fetchall()
            cols = [d[0] for d in cur.description] if cur.description else []
        finally:
            cur.close()

        if as_df:
            return pd.DataFrame(rows, columns=cols)
        return rows
    except pymysql.err.MySQLError as e:
        raise _wrap(e, sql, params) from e
    finally:
        conn.close()


def execute(sql, params=None, many=False):
    """通用写入 / 更新。调用方负责入库前完成全部转置。"""
    try:
        conn = get_conn()
    except pymysql.err.MySQLError as e:
        raise _wrap(e, sql, params) from e

    try:
        cur = conn.cursor()
        try:
            if many:
                cur.executemany(sql, params)
            else:
                cur.execute(sql, params or ())
            conn.commit()
            return cur.rowcount
        except pymysql.err.MySQLError as e:
            conn.rollback()
            raise _wrap(e, sql, params) from e
        finally:
            cur.close()
    finally:
        conn.close()
