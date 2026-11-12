# -*- coding: utf-8 -*-
"""executor.py —— 业务运行中心

职责（待建）：
1. 读取 work_order 的 JSON（nodes / edges）。
2. 交由 DAG 引擎执行，产出多步骤或整体结果。
3. 承载 process 域的零散业务函数（如案例池）。

说明：work_order.py 只负责工单存储（save / list / get），
本文件负责执行。二者合起来构成"存"与"跑"。
"""
from infra.core import db


# ═══ 案例池 ═══
def add_case_stock(code, name, tag="default", note=""):
    """添加案例股票（已存在则更新名称和备注）"""
    sql = """INSERT INTO case_stocks (code, name, tag, note)
             VALUES (%s, %s, %s, %s)
             ON DUPLICATE KEY UPDATE name=VALUES(name), note=VALUES(note)"""
    return db.execute(sql, (code, name, tag, note))


def list_case_stocks(tag=None):
    """获取案例列表（可按 tag 过滤）"""
    if tag:
        sql = "SELECT code, name, tag, note, created_at FROM case_stocks WHERE tag = %s ORDER BY id DESC"
        return db.query(sql, (tag,), as_df=True)
    sql = "SELECT code, name, tag, note, created_at FROM case_stocks ORDER BY id DESC"
    return db.query(sql, as_df=True)


def remove_case_stock(code, tag="default"):
    """从案例池中移除某只股票"""
    sql = "DELETE FROM case_stocks WHERE code = %s AND tag = %s"
    return db.execute(sql, (code, tag))
