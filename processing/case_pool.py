# -*- coding: utf-8 -*-
"""case_pool.py —— 案例股票池（存取）"""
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
