# -*- coding: utf-8 -*-
"""
infrastructure/core/sync_db.py —— 数据同步脚本
职责：
  1. 增量同步 User_base（基础画像，去除 price）
  2. 增量同步 User_daily（日线宽表，极简防呆版）
原则：严禁 DROP / 覆盖，只 INSERT。
"""
import os
import sys

sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infrastructure.core import db_io

def sync_user_base():
    print("🔄 开始同步 User_base ...")
    
    # 1. 新增 User_base 中不存在的股票（排除 price 字段）
    sql_new_stocks = """
        INSERT INTO User_base (code, name, share, mkt_cap)
        SELECT 
            p.pcode, 
            p.name, 
            p.总股本 / 100000000.0,
            0
        FROM 概要 p
        LEFT JOIN User_base u ON p.pcode = u.code
        WHERE u.code IS NULL
    """
    inserted = db_io.execute(sql_new_stocks)
    if inserted > 0:
        print(f"  ✅ 新增 {inserted} 只股票进入 User_base")

    # 2. 更新所有股票的最新市值
    sql_update_cap = """
        UPDATE User_base u
        JOIN (
            SELECT 代码, 收盘 
            FROM 日线 
            WHERE (代码, 日期) IN (SELECT 代码, MAX(日期) FROM 日线 GROUP BY 代码)
        ) d ON u.code = d.代码
        SET u.mkt_cap = u.share * d.收盘
    """
    updated = db_io.execute(sql_update_cap)
    print(f"  ✅ 刷新了 {updated} 只股票的最新市值。")

def sync_user_daily():
    print("🔄 开始同步 User_daily ...")
    
    # 查询当前宽表最新日期
    res = db_io.query("SELECT MAX(日期) FROM User_daily")
    max_date = res[0][0] if res and res[0] else None
    
    if max_date:
        print(f"  当前 User_daily 最新日期为 {max_date}，执行增量同步...")
        date_filter = f"AND d.日期 > '{max_date}'"
    else:
        print("  User_daily 为空，执行全量初始化同步...")
        date_filter = ""

    # 核心改造：采用极简防御性 Insert，只插入基础四价和量额，绝不碰均线等可能未建好的字段
    # 采用 LEFT JOIN 防重复插入
    sql_sync_daily = f"""
        INSERT INTO User_daily (
            code, 日期, 日线ID, 开盘, 最高, 最低, 收盘, 
            日成交量, 日成交额
        )
        SELECT 
            d.代码, d.日期, d.日线ID, 
            d.开盘, d.最高, d.最低, d.收盘, 
            d.成交量, d.成交额
        FROM 日线 d
        LEFT JOIN User_daily u ON d.代码 = u.code AND d.日期 = u.日期
        WHERE u.code IS NULL {date_filter}
    """
    
    inserted = db_io.execute(sql_sync_daily)
    print(f"  ✅ 成功追加 {inserted} 行日线基础数据进入 User_daily。")

if __name__ == "__main__":
    print("🚀 开始执行数据同步任务")
    sync_user_base()
    sync_user_daily()
    print("🎉 同步任务全部完成！")
