# -*- coding: utf-8 -*-
"""
infrastructure/core/sync.py —— 数据同步总控脚本
执行顺序：
  1. 第一轮：更新源表（概要、日线），只认自身白名单。
  2. 第二轮：基于日线增量，计算并更新（交易日、日均线、日线天数）。
  3. 第三步：基于日线及派生指标，拼装并更新宽表（User_daily），只认自身白名单。
"""
import os
import sys
import time
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infrastructure.core import db_io

def safe_execute(sql, params=None):
    """🛡️ 物理安全锁：严禁执行 DROP 或 TRUNCATE"""
    upper_sql = sql.upper()
    if "DROP " in upper_sql or "TRUNCATE " in upper_sql:
        raise ValueError(f"🚨 严重违规：检测到删除/清空操作，已被系统强制拦截！\nSQL: {sql}")
    return db_io.execute(sql, params)

# ==========================================
# 第一步：源表更新 (概要 + 日线)
# ==========================================
def step1_sync_sources():
    print("\n" + "="*50)
    print("🚀 [Step 1] 开始更新源表 (概要 + 日线)...")

    # 1. 概要更新（只认概要自身的白名单）
    print("🔄 更新概要 (基础档案)...")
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

    # 2. 日线更新（只认日线自身的白名单）
    print("🔄 更新日线 (四价行情)...")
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

# ==========================================
# 第二步：派生指标计算 (交易日 + 日均线 + 日线天数)
# ==========================================
def step2_calc_metrics():
    print("\n" + "="*50)
    print("🚀 [Step 2] 开始计算派生指标...")

    # 1. 交易日更新
    print("🔄 更新交易日表...")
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

    # 获取新增的日线ID
    new_ids = [r[0] for r in db_io.query("""
        SELECT 日线ID FROM 日线 
        LEFT JOIN 日均线 ON 日线.日线ID = 日均线.ID 
        WHERE 日均线.ID IS NULL
    """)]
    
    if not new_ids:
        print("  ✅ 没有需要计算的新增日线数据。")
        return

    print(f"  🔍 发现 {len(new_ids)} 条新日线数据需要计算。")

    # 2. 日均线计算
    print("🔄 更新日均线 (MA5/10/60 + 换手率)...")
    sql_insert_ma = """
        INSERT INTO 日均线 (ID, MA5, MA10, MA60, 换手率TR)
        SELECT 
            d.日线ID,
            (SELECT AVG(d2.收盘) FROM 日线 d2 WHERE d2.代码 = d.代码 AND d2.日期 <= d.日期 ORDER BY d2.日期 DESC LIMIT 5),
            (SELECT AVG(d3.收盘) FROM 日线 d3 WHERE d3.代码 = d.代码 AND d3.日期 <= d.日期 ORDER BY d3.日期 DESC LIMIT 10),
            (SELECT AVG(d4.收盘) FROM 日线 d4 WHERE d4.代码 = d.代码 AND d4.日期 <= d.日期 ORDER BY d4.日期 DESC LIMIT 60),
            IFNULL(d.成交量 / NULLIF((SELECT 总股本 FROM 概要 WHERE pcode = d.代码), 0), 0)
        FROM 日线 d
        LEFT JOIN 日均线 a ON d.日线ID = a.ID
        WHERE a.ID IS NULL
    """
    try:
        inserted_a = safe_execute(sql_insert_ma)
        print(f"  ✅ 日均线计算并追加: {inserted_a} 行。")
    except Exception as e:
        print(f"  ⚠️ 日均线更新失败: {e}")

    # 3. 日线天数计算
    print("🔄 更新日线天数...")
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

# ==========================================
# 第三步：宽表更新 (User_daily)
# ==========================================
def step3_sync_user_daily():
    print("\n" + "="*50)
    print("🚀 [Step 3] 开始更新 User_daily 宽表...")

    # 1. 获取宽表自身的锚点
    res = db_io.query("SELECT MAX(日线ID) FROM User_daily")
    max_id = res[0][0] if res and res[0] and res[0][0] else 0
    
    # 2. 获取宽表自身的白名单
    whitelist = [r[0] for r in db_io.query("SELECT DISTINCT code FROM User_daily")]
    if not whitelist:
        print("  ⚠️ User_daily 表为空，跳过宽表同步。")
        return
    print(f"  🔍 当前最新日线ID: {max_id} | 锁定白名单股票: {len(whitelist)} 只。")

    codes_str = "','".join(whitelist)

    # 3. 增量拼装并插入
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
        print(f"  ✅ User_daily 同步完成: 追加 {inserted} 行新数据。")
    except Exception as e:
        print(f"  ❌ User_daily 同步失败: {e}")

# ==========================================
# 主控入口
# ==========================================
def run_full_sync():
    start_time = time.time()
    print("⏱️ 开始执行全量数据同步任务...")
    
    try:
        step1_sync_sources()
        step2_calc_metrics()
        step3_sync_user_daily()
    except Exception as e:
        print(f"\n🚨 任务执行中发生致命错误，同步中止: {e}")
        return

    elapsed = time.time() - start_time
    print("\n" + "="*50)
    print(f"🎉 所有同步任务执行完毕！总耗时: {elapsed:.2f} 秒。")

if __name__ == "__main__":
    run_full_sync()
