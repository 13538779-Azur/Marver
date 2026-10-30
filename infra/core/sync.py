# -*- coding: utf-8 -*-
import os
import sys
import time
import pandas as pd
import numpy as np
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from Infra.core import loader

def run_metrics_sync(progress_cb=None):
    def log(msg):
        print(msg)
        if progress_cb: progress_cb(msg)
        
    def to_ts(val):
        """业务层适配loader裸查询(as_df=False)返回的date对象；底座loader不改动原生返回类型"""
        if val is None:
            return None
        return pd.Timestamp(val)

    start_time = time.time()
    log("⏱️ 开始执行同步任务...")

    # 第一步：查源表白名单
    log("[1/9] 查源表白名单 (日线)...")
    source_whitelist = [r[0] for r in loader.query("SELECT DISTINCT 代码 FROM 日线")]
    log(f"      源表锁定股票: {len(source_whitelist)} 只。")

    # 第二步：查源表最后一天（用日期卡边界）
    log("[2/9] 查源表最后一天...")
    res_max_date = loader.query("SELECT MAX(日期) FROM 日线")
    raw_max_daily = res_max_date[0][0] if res_max_date and res_max_date[0] else None
    max_daily_date = to_ts(raw_max_daily)
    log(f"      当前源表最后一天: {max_daily_date}")

    # 第三步：查字段映射
    # （代码内直接映射）

    # 第四步：查概要
    log("[4/9] 查概要表...")
    df_gaiyao = loader.query("SELECT pcode, 总股本 FROM 概要", as_df=True)

    # 第五步：更新交易日
    log("[5/9] 更新交易日...")
    inserted_t = loader.execute("INSERT IGNORE INTO 交易日 (交易日期) SELECT DISTINCT 日期 FROM 日线")
    if inserted_t > 0:
        log(f"      ✅ 交易日新增: {inserted_t} 天。")
    else:
        log("      ✅ 交易日已就绪 (0 天新增，可能已由抓取引擎提前写入)。")

    # 第六步：算日均线
    log("[6/9] 计算并追加日均线...")
    try:
        # 查宽表最后一天
        res_ud = loader.query("SELECT MAX(日期) FROM User_daily")
        raw_max_ud = res_ud[0][0] if res_ud and res_ud[0] else None
        max_ud_date = to_ts(raw_max_ud)
     
        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 无新数据，跳过均线计算。")
        else:
            # 用日期找需要算的新股票
            date_filter = f"AND 日期 > '{max_ud_date.date()}'" if max_ud_date else ""
            new_stocks_query = f"SELECT DISTINCT 代码 FROM 日线 WHERE 1=1 {date_filter}"
            new_codes = [r[0] for r in loader.query(new_stocks_query)]
            
            if new_codes:
                codes_str = "','".join(new_codes)
                # 提取涉及股票的数据算均线（近100条防脏数据）
                df = loader.query(f"SELECT 日线ID, 代码, 日期, 收盘, 成交量 FROM 日线 WHERE 代码 IN ('{codes_str}') ORDER BY 代码, 日期 ASC", as_df=True)
                df = df.groupby('代码').tail(100).reset_index(drop=True)
                df = df.merge(df_gaiyao, left_on='代码', right_on='pcode', how='left')

                # 依赖底层纯计算工具进行加工
                from Infra.support.indicators import calc_daily_indicators
                df = calc_daily_indicators(df)

                # 只取比宽表日期大的新数据
                df_insert = df[df['日期'] > max_ud_date] if max_ud_date else df
                

                if not df_insert.empty:
                    cols = ['日线ID', 'MA5', 'MA10', 'MA20', 'MA40', 'MA60', 'VA3', 'VA5', 'VA10', 'VA20', '换手率TR', '三日换手率', '五日换手率']
                    loader.execute("INSERT IGNORE INTO 日均线 (ID, MA5, MA10, MA20, MA40, MA60, VA3, VA5, VA10, VA20, 换手率TR, 三日换手率, 五日换手率) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)", df_insert[cols].values.tolist(), many=True)
                    log(f"      ✅ 日均线追加 {len(df_insert)} 行。")
    except Exception as e:
        log(f"      ❌ 日均线更新失败: {e}")
        return False

    # 第七步：第二次白名单
    log("[7/9] 查用户表白名单 (User_daily)...")
    user_whitelist = [r[0] for r in loader.query("SELECT DISTINCT 代码 FROM User_daily")]
    codes_ud_str = "','".join(user_whitelist)

    # 第八步：准备拼装
    log("[8/9] 准备拼装数据...")

    # 第九步：追加宽表
    log("[9/9] 追加数据到宽表 User_daily...")
    try:
        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 宽表无需新增数据。")
        else:
            # 这里严格用 ID 进行 JOIN 串联（d.日线ID = a.ID）
            sql_sync = f"""
                INSERT IGNORE INTO User_daily (
                    代码, 日期, 日线ID, 开盘, 最高, 最低, 收盘, 
                    成交量, 盘后成交量, 成交额, 
                    MA5, MA10, MA20, MA40, MA60, 换手率TR,
                    TA3, TA5, CP, TP, 盘后异动
                )
                SELECT 
                    d.代码, d.日期, d.日线ID, d.开盘, d.最高, d.最低, d.收盘, 
                    d.成交量, d.盘后成交量, d.成交额, 
                    a.MA5, a.MA10, a.MA20, a.MA40, a.MA60, a.换手率TR,
                    a.三日换手率 AS TA3, a.五日换手率 AS TA5, 
                    ROUND(d.成交额 / NULLIF(d.成交量, 0), 4) AS CP, 
                    ROUND((d.最高 + d.最低 + d.收盘) / 3, 4) AS TP, 
                    ROUND(IFNULL(d.盘后成交量, 0) / NULLIF(d.成交量 + IFNULL(d.盘后成交量, 0), 0), 2) AS 盘后异动
                FROM 日线 d
                JOIN 日均线 a ON d.日线ID = a.ID
                WHERE d.日期 > '{max_ud_date.date()}' AND d.代码 IN ('{codes_ud_str}')
            """
            inserted = loader.execute(sql_sync)
            log(f"      ✅ 宽表追加成功: {inserted} 行。")
    except Exception as e:
        log(f"      ❌ 宽表追加失败: {e}")
        return False

    log(f"🎉 同步完毕！总耗时: {time.time() - start_time:.2f} 秒。")
    return True

if __name__ == "__main__":
    run_metrics_sync()
