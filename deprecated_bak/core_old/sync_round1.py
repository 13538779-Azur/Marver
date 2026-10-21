# -*- coding: utf-8 -*-
"""第一轮更新：概要(1) + 日线(3) (跳过交易明细(2))"""
import os
import sys
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infrastructure.core import db_io

def safe_execute(sql, params=None):
    """🛡️ 物理安全锁：严禁执行 DROP 或 TRUNCATE"""
    upper_sql = sql.upper()
    if "DROP " in upper_sql or "TRUNCATE " in upper_sql:
        raise ValueError(f"🚨 严重违规：检测到删除/清空操作，已被系统强制拦截！\nSQL: {sql}")
    return db_io.execute(sql, params)

def round1_update():
    print("🚀 开始第一轮更新 (概要 + 日线)...")

    # ==========================================
    # 第一步：更新概要 (仅限概要表已有的股票)
    # ==========================================
    print("🔄 步骤一：更新概要 (扫描概要与临时表的交集)...")
    # 防呆：强制 JOIN 概要自身，过滤掉临时表里多出来的新股票
    sql_update_gaiyao = """
        UPDATE 概要 g
        JOIN temp_gaiyao t ON g.pcode = t.pcode
        SET g.总股本 = t.总股本, 
            g.name = t.name
    """
    try:
        updated_g = safe_execute(sql_update_gaiyao)
        print(f"  ✅ 概要更新完成: {updated_g} 行。")
    except Exception as e:
        print(f"  ⚠️ 概要更新跳过或失败: {e}")

    # ==========================================
    # 第二步：更新日线 (仅限日线表已有的股票)
    # ==========================================
    print("🔄 步骤二：更新日线 (扫描日线与临时表的交集)...")
    # 防呆：LEFT JOIN 日线自身，既过滤新股，又过滤重复日期
    sql_insert_daily = """
        INSERT INTO 日线 (代码, 日期, 日线ID, 开盘, 最高, 最低, 收盘, 昨收, 成交量, 成交额)
        SELECT t.代码, t.日期, t.日线ID, t.开盘, t.最高, t.最低, t.收盘, t.昨收, t.成交量, t.成交额
        FROM temp_daily t
        JOIN (SELECT DISTINCT 代码 FROM 日线) b ON t.代码 = b.代码
        LEFT JOIN 日线 d ON t.代码 = d.代码 AND t.日期 = d.日期
        WHERE d.代码 IS NULL
    """
    try:
        inserted_d = safe_execute(sql_insert_daily)
        print(f"  ✅ 日线增量追加完成: {inserted_d} 行。")
    except Exception as e:
        print(f"  ⚠️ 日线更新跳过或失败: {e}")

    print("🎉 第一轮更新结束！")

if __name__ == "__main__":
    round1_update()
