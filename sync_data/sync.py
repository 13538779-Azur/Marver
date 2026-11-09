# -*- coding: utf-8 -*-
import os
import sys
import time
import pandas as pd
import numpy as np
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infra.core import db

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
    source_whitelist = [r['代码'] for r in db.query("SELECT DISTINCT 代码 FROM 日线")]
    log(f"      源表锁定股票: {len(source_whitelist)} 只。")

    # 第二步：查源表最后一天（用日期卡边界）
    log("[2/9] 查源表最后一天...")
    res_max_date = db.query("SELECT MAX(日期) AS max_date FROM 日线")
    raw_max_daily = res_max_date[0]['max_date'] if res_max_date and res_max_date[0]['max_date'] else None
    max_daily_date = to_ts(raw_max_daily)
    log(f"      当前源表最后一天: {max_daily_date}")

    # 第三步：查字段映射
    # （代码内直接映射）

    # 第四步：查概要
    log("[4/9] 查概要表...")
    df_gaiyao = db.query("SELECT pcode, 总股本 FROM 概要", as_df=True)

    # 第五步：更新交易日
    log("[5/9] 更新交易日...")
    inserted_t = db.execute("INSERT IGNORE INTO 交易日 (交易日期) SELECT DISTINCT 日期 FROM 日线")
    if inserted_t > 0:
        log(f"      ✅ 交易日新增: {inserted_t} 天。")
    else:
        log("      ✅ 交易日已就绪 (0 天新增，可能已由抓取引擎提前写入)。")

    # 第六步：算日均线
    log("[6/9] 计算并追加日均线...")
    try:
        # 查宽表最后一天
        res_ud = db.query("SELECT MAX(日期) AS max_date FROM User_daily")
        raw_max_ud = res_ud[0]['max_date'] if res_ud and res_ud[0]['max_date'] else None
        max_ud_date = to_ts(raw_max_ud)
     
        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 无新数据，跳过均线计算。")
        else:
            # 用日期找需要算的新股票
            date_filter = f"AND 日期 > '{max_ud_date.date()}'" if max_ud_date else ""
            new_stocks_query = f"SELECT DISTINCT 代码 FROM 日线 WHERE 1=1 {date_filter}"
            new_codes = [r['代码'] for r in db.query(new_stocks_query)]
            
            if new_codes:
                codes_str = "','".join(new_codes)
                # 提取涉及股票的数据算均线（近100条防脏数据）
                df = db.query(f"SELECT 日线ID, 代码, 日期, 最高, 最低, 收盘, 成交量 FROM 日线 WHERE 代码 IN ('{codes_str}') ORDER BY 代码, 日期 ASC", as_df=True)
                df = df.groupby('代码').tail(100).reset_index(drop=True)
                df = df.merge(df_gaiyao, left_on='代码', right_on='pcode', how='left')

                # 依赖底层纯计算工具进行加工
                from factory.process.nodes.calculators.indicators import calc_daily_indicators, calc_mean_indicators
                df = calc_daily_indicators(df)
                df = calc_mean_indicators(df)

                # 只取比宽表日期大的新数据
                df_insert = df[pd.to_datetime(df['日期']) > max_ud_date] if max_ud_date else df

                if not df_insert.empty:
                    cols = ['日线ID', 'MA5', 'MA10', 'MA20', 'MA40', 'MA60', '换手率TR', '三日换手率', '五日换手率']
                    db.execute("INSERT IGNORE INTO 日均线 (ID, MA5, MA10, MA20, MA40, MA60, 换手率TR, 三日换手率, 五日换手率) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)", df_insert[cols].values.tolist(), many=True)
                    log(f"      ✅ 日均线追加 {len(df_insert)} 行。")
    except Exception as e:
        log(f"      ❌ 日均线更新失败: {e}")
        return False

    # 第七步：第二次白名单
    log("[7/9] 查用户表白名单 (User_daily)...")
    user_whitelist = [r['代码'] for r in db.query("SELECT DISTINCT 代码 FROM User_daily")]
    codes_ud_str = "','".join(user_whitelist)
    # 加上这行，打印真实的长度
    log(f"      🚨 当前白名单数量: {len(user_whitelist)} 只")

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
                WHERE d.代码 IN ('{codes_ud_str}')
                  AND d.日期 > '{max_ud_date.date()}'
            """
            inserted = db.execute(sql_sync)
            log(f"      ✅ 宽表追加成功: {inserted} 行。")
    except Exception as e:
        log(f"      ❌ 宽表追加失败: {e}")
        return False
        
    # ============ 第十步：K线形态 9 列逐日补算（算法=patch_user_daily.py，喂窗口=增量） ============
    from factory.process.nodes.calculators.indicators import calc_kline_indicators, calc_ohlc_pct
    # 原有9列 + 四价4列
    UPDATE_COLS = ['daily_return', 'amplitude', 'gap', 'upper_shadow', 'upper_shadow_ratio',
                   'lower_shadow', 'lower_shadow_ratio', 'body_change', 'body_change_ratio',
                   'open_pct', 'close_pct', 'high_pct', 'low_pct']
    try:
        if not max_ud_date:
            log("[10/10] 宽表无历史基准，跳过 9 列补算。")
        else:
            # 10.1 取数：新行（本次刚追加）+ 锚行（每股 日期≤边界 的最后一行，只当前收踏板，不算不写）
            base = ['日线ID', '代码', '日期', '开盘', '最高', '最低', '收盘']
            rows = db.query(
                f"SELECT {', '.join(base)} FROM User_daily "
                f"WHERE 日期 > '{max_ud_date.date()}' AND upper_shadow IS NULL")
            if not rows:
                log("[10/10] 无新增行，跳过 9 列补算。")
            else:
                arows = db.query(
                    f"SELECT u.日线ID, u.代码, u.日期, u.开盘, u.最高, u.最低, u.收盘 "
                    f"FROM User_daily u "
                    f"JOIN (SELECT MAX(日线ID) AS mid FROM User_daily "
                    f"      WHERE 日期 <= '{max_ud_date.date()}' GROUP BY 代码) t "
                    f"ON u.日线ID = t.mid")
                
                adf = pd.DataFrame(arows) # 直接转，字典的key就是列名
                adf['_new'] = 0
                
                df = pd.DataFrame(rows)
                df['_new'] = 1
                
                df = pd.concat([adf, df], ignore_index=True) \
                       .sort_values(['代码', '日期'], kind='stable').reset_index(drop=True)
                df['日线ID'] = df['日线ID'].astype(int)
                for c in base[3:]:
                    df[c] = pd.to_numeric(df[c], errors='coerce')
                # 10.2 daily_return / amplitude（锚行已就位，新行首行 shift(1) 咬到前收）
                prev_close = df.groupby('代码', sort=False)['收盘'].shift(1)
                rng = df['最高'] - df['最低']
                df['daily_return'] = ((df['收盘'] / prev_close - 1) * 100).round(2)
                df['amplitude'] = (rng / prev_close * 100).round(2)
                # 10.3 K线 7 列：调算子（含一字板 safe_rng → 3 个 ratio 列置 0）
                df = calc_kline_indicators(df, overwrite=True)
                # 新增：计算四价指标，并直接把 gap 和 daily_return 透传给 open_pct 和 close_pct
                df = calc_ohlc_pct(df, overwrite=True)
                df['open_pct']  = df['gap']
                df['close_pct'] = df['daily_return']
                # 10.4 剥锚行，只留新行
                df = df[df['_new'] == 1].drop(columns='_new').reset_index(drop=True)
                # 10.5 异常值护栏：|值| > 999.99（decimal(5,2) 上限）→ 该格置 NULL 不写
                LIMIT = 999.99
                bad_cell = df[UPDATE_COLS].abs() > LIMIT
                if bool(bad_cell.any(axis=1).any()):
                    log(f" ⚠️ 异常值 {int(bad_cell.any(axis=1).sum())} 行 / {int(bad_cell.values.sum())} 格"
                        f"（|值| 超 ±{LIMIT}，源=脏OHLC），跳过不写。")
                    df[UPDATE_COLS] = df[UPDATE_COLS].mask(bad_cell)
                # 10.6 批量写回：CASE 多行 UPDATE，500 行/语句，逐批 commit
                todo = df[UPDATE_COLS].notna().any(axis=1)
                sub = df.loc[todo, UPDATE_COLS + ['日线ID']]
                n = len(sub)
                if n == 0:
                    log("[10/10] 9 列全为空，0 行写回。")
                else:
                    BATCH = 500
                    ids = sub['日线ID'].astype(int).tolist()
                    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]]
                            for c in UPDATE_COLS}
                    done = 0
                    for k in range(0, n, BATCH):
                        chunk = ids[k:k + BATCH]
                        m = len(chunk)
                        set_expr = ", ".join(
                            f"{c}=CASE 日线ID " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
                            for c in UPDATE_COLS)
                        sql = (f"UPDATE User_daily SET {set_expr} "
                               f"WHERE 日线ID IN ({','.join(['%s'] * m)})")
                        params = []
                        for c in UPDATE_COLS:
                            for i in range(m):
                                params += [chunk[i], vals[c][k + i]]
                        params += chunk
                        db.execute(sql, tuple(params))
                        if hasattr(db, 'commit'):
                            db.commit()
                        done += m
                        log(f" ⏳ 9 列已写回 {done}/{n} ...")
                    log(f" ✅ [10/10] 9 列补算完成，共 {n} 行。")
    except Exception as e:
        log(f" ❌ 9 列补算失败: {e}")
        return False

    log(f"🎉 同步完毕！总耗时: {time.time() - start_time:.2f} 秒。")
    return True

if __name__ == "__main__":
    run_metrics_sync()