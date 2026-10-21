# -*- coding: utf-8 -*-
"""第三步：自动更新 User_daily 宽表"""
import os
import sys
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infrastructure.core import db_io

def safe_execute(sql, params=None):
    upper_sql = sql.upper()
    if "DROP " in upper_sql or "TRUNCATE " in upper_sql:
        raise ValueError(f"🚨 违规操作被拦截：{sql}")
    return db_io.execute(sql, params)

def sync_user_daily():
    print("🚀 开始同步 User_daily 宽表...")

    # 1. 获取 User_daily 里当前同步到的最新 日线ID
    res = db_io.query("SELECT MAX(日线ID) FROM User_daily")
    max_id = res[0][0] if res and res[0] and res[0][0] else 0
    print(f"🔍 当前 User_daily 的最新 日线ID 为: {max_id}")

    # 2. 核心修正：获取 User_daily 自己的白名单
    whitelist = [r[0] for r in db_io.query("SELECT DISTINCT code FROM User_daily")]
    if not whitelist:
        print("⚠️ User_daily 表为空，取消同步。(请先手动初始化股票池)")
        return
    print(f"✅ 锁定 User_daily 自身的白名单股票 {len(whitelist)} 只。")

    # 为了防止 IN 语句过长，通常分批处理，但考虑到 MVP 单机，这里直接用 IN
    codes_str = "','".join(whitelist)

    # 3. 构建增量同步 SQL
    # 核心防呆：d.日线ID > max_id 增量拉取；
    #          d.代码 IN ('白名单') 确保绝不新增。
    print("🔄 正在将 日线 + 均线 + 天数 拼装并写入 User_daily...")
    sql_sync = f"""
        INSERT INTO User_daily (
            code, 日期, 日线ID, 开盘, 最高, 最低, 收盘, 
            日成交量, 日成交额, 换手率TR, MA5, MA60, 
            最低价60日
        )
        SELECT 
            d.代码, d.日期, d.日线ID, 
            d.开盘, d.最高, d.最低, d.收盘, 
            d.成交量, d.成交额, 
            a.换手率TR, a.MA5, a.MA60, 
            b.最低价60日
        FROM 日线 d
        LEFT JOIN 日均线 a ON d.日线ID = a.ID
        LEFT JOIN 日线天数 b ON d.日线ID = b.ID
        WHERE d.日线ID > {max_id} AND d.代码 IN ('{codes_str}')
        ORDER BY d.日线ID ASC
    """
    
    try:
        inserted = safe_execute(sql_sync)
        print(f"✅ 同步完成！成功向 User_daily 追加了 {inserted} 行新数据。")
    except Exception as e:
        print(f"❌ 同步失败: {e}")

if __name__ == "__main__":
    sync_user_daily()
