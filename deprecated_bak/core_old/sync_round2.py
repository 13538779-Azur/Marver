# -*- coding: utf-8 -*-
"""第二轮更新：交易日 + 日均线 + 日线天数"""
import os
import sys
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infrastructure.core import db_io

def safe_execute(sql, params=None):
    upper_sql = sql.upper()
    if "DROP " in upper_sql or "TRUNCATE " in upper_sql:
        raise ValueError(f"🚨 违规操作被拦截：{sql}")
    return db_io.execute(sql, params)

def round2_update():
    print("🚀 开始第二轮更新 (交易日 + 日均线 + 日线天数)...")

    # ==========================================
    # 1. 更新交易日表 (补全时间轴)
    # ==========================================
    print("🔄 步骤一：更新交易日表...")
    sql_trade_date = """
        INSERT INTO 交易日 (交易日期)
        SELECT DISTINCT 日期 FROM 日线
        WHERE 日期 NOT IN (SELECT 交易日期 FROM 交易日)
        ORDER BY 日期 ASC
    """
    try:
        inserted_t = safe_execute(sql_trade_date)
        print(f"  ✅ 交易日新增: {inserted_t} 天。")
    except Exception as e:
        print(f"  ⚠️ 交易日更新失败: {e}")

    # 获取当前需要计算的最新 日线ID 列表 (即日均线表里还没有的)
    new_ids = [r[0] for r in db_io.query("""
        SELECT 日线ID FROM 日线 
        LEFT JOIN 日均线 ON 日线.日线ID = 日均线.ID 
        WHERE 日均线.ID IS NULL
    """)]
    
    if not new_ids:
        print("✅ 没有需要计算的新增日线数据，第二轮跳过计算。")
        return
    else:
        print(f"🔍 发现 {len(new_ids)} 条新日线数据需要计算。")

    # ==========================================
    # 2. 更新日均线表
    # ==========================================
    print("🔄 步骤二：更新日均线...")
    # 核心修正：换手率TR = 成交量 / 总股本，并加入 NULLIF 防止除0报错
    sql_insert_ma = """
        INSERT INTO 日均线 (ID, MA5, MA10, MA60, 换手率TR)
        SELECT 
            d.日线ID,
            (SELECT AVG(d2.收盘) FROM 日线 d2 WHERE d2.代码 = d.代码 AND d2.日期 <= d.日期 ORDER BY d2.日期 DESC LIMIT 5) AS MA5,
            (SELECT AVG(d3.收盘) FROM 日线 d3 WHERE d3.代码 = d.代码 AND d3.日期 <= d.日期 ORDER BY d3.日期 DESC LIMIT 10) AS MA10,
            (SELECT AVG(d4.收盘) FROM 日线 d4 WHERE d4.代码 = d.代码 AND d4.日期 <= d.日期 ORDER BY d4.日期 DESC LIMIT 60) AS MA60,
            IFNULL(
                d.成交量 / NULLIF((SELECT 总股本 FROM 概要 WHERE pcode = d.代码), 0), 
            0) AS 换手率TR
        FROM 日线 d
        LEFT JOIN 日均线 a ON d.日线ID = a.ID
        WHERE a.ID IS NULL
    """
    try:
        inserted_a = safe_execute(sql_insert_ma)
        print(f"  ✅ 日均线计算并追加: {inserted_a} 行。")
    except Exception as e:
        print(f"  ⚠️ 日均线更新失败: {e}")

    # ==========================================
    # 3. 更新日线天数表
    # ==========================================
    print("🔄 步骤三：更新日线天数...")
    # 注：这里仅演示计算最低价60日和间隔天数占位，复杂天数字段请按需补充
    sql_insert_days = """
        INSERT INTO 日线天数 (ID, 间隔60最低天数, 最低价60日)
        SELECT 
            d.日线ID,
            0 AS 间隔60最低天数, 
            (SELECT MIN(d2.最低) FROM 日线 d2 WHERE d2.代码 = d.代码 AND d2.日期 <= d.日期 ORDER BY d2.日期 DESC LIMIT 60) AS 最低价60日
        FROM 日线 d
        LEFT JOIN 日线天数 b ON d.日线ID = b.ID
        WHERE b.ID IS NULL
    """
    try:
        inserted_days = safe_execute(sql_insert_days)
        print(f"  ✅ 日线天数计算并追加: {inserted_days} 行。")
    except Exception as e:
        print(f"  ⚠️ 日线天数更新失败: {e}")

    print("🎉 第二轮（第三步）更新结束！")

if __name__ == "__main__":
    round2_update()
