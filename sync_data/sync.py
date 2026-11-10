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
    source_whitelist = [r['code'] for r in db.query("SELECT DISTINCT code FROM 日线")]
    log(f"      源表锁定股票: {len(source_whitelist)} 只。")

    # 第二步：查源表最后一天（用date卡边界）
    log("[2/9] 查源表最后一天...")
    res_max_date = db.query("SELECT MAX(date) AS max_date FROM 日线")
    raw_max_daily = res_max_date[0]['max_date'] if res_max_date and res_max_date[0]['max_date'] else None
    max_daily_date = to_ts(raw_max_daily)
    log(f"      当前源表最后一天: {max_daily_date}")

    # 第三步：查字段映射
    # （code内直接映射）

    # 第四步：查概要
    log("[4/9] 查概要表...")
    df_gaiyao = db.query("SELECT pcode, total_share FROM 概要", as_df=True)

    # 第五步：更新交易日
    log("[5/9] 更新交易日...")
    inserted_t = db.execute("INSERT IGNORE INTO 交易日 (trade_date) SELECT DISTINCT date FROM 日线")
    if inserted_t > 0:
        log(f"      ✅ 交易日新增: {inserted_t} 天。")
    else:
        log("      ✅ 交易日已就绪 (0 天新增，可能已由抓取引擎提前写入)。")

    # 第六步：算日均线
    log("[6/9] 计算并追加日均线...")
    try:
        # 查宽表最后一天
        res_ud = db.query("SELECT MAX(date) AS max_date FROM User_daily")
        raw_max_ud = res_ud[0]['max_date'] if res_ud and res_ud[0]['max_date'] else None
        max_ud_date = to_ts(raw_max_ud)
     
        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 无新数据，跳过均线计算。")
        else:
            # 用date找需要算的新股票
            date_filter = f"AND date > '{max_ud_date.date()}'" if max_ud_date else ""
            new_stocks_query = f"SELECT DISTINCT code FROM 日线 WHERE 1=1 {date_filter}"
            new_codes = [r['code'] for r in db.query(new_stocks_query)]
            
            if new_codes:
                codes_str = "','".join(new_codes)
                # 提取涉及股票的数据算均线（近100条防脏数据）
                df = db.query(f"SELECT day_id, code, date, high, low, close, volume FROM 日线 WHERE code IN ('{codes_str}') ORDER BY code, date ASC", as_df=True)
                df = df.groupby('code').tail(100).reset_index(drop=True)
                df = df.merge(df_gaiyao, left_on='code', right_on='pcode', how='left')

                # 依赖底层纯计算工具进行加工
                from factory.process.nodes.calculators.indicators import calc_daily_indicators, calc_mean_indicators
                df = calc_daily_indicators(df)
                df = calc_mean_indicators(df)

                # 只取比宽表date大的新数据
                df_insert = df[pd.to_datetime(df['date']) > max_ud_date] if max_ud_date else df

                if not df_insert.empty:
                    cols = ['day_id', 'ma5', 'ma10', 'ma20', 'ma40', 'ma60', 'turnover_ratio', 'turnover_ma3', 'turnover_ma5']
                    db.execute("INSERT IGNORE INTO 日均线 (day_id, ma5, ma10, ma20, ma40, ma60, turnover_ratio, turnover_ma3, turnover_ma5) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)", df_insert[cols].values.tolist(), many=True)
                    log(f"      ✅ 日均线追加 {len(df_insert)} 行。")
    except Exception as e:
        log(f"      ❌ 日均线更新失败: {e}")
        return False

    # 第七步：第二次白名单
    log("[7/9] 查用户表白名单 (User_daily)...")
    user_whitelist = [r['code'] for r in db.query("SELECT DISTINCT code FROM User_daily")]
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
            # 这里严格用 ID 进行 JOIN 串联（d.day_id = a.day_id）
            sql_sync = f"""
                INSERT IGNORE INTO User_daily (
                    code, date, day_id, open, high, low, close, 
                    volume, post_volume, amount, 
                    ma5, ma10, ma20, ma40, ma60, turnover_ratio,
                    turnover_ma3, turnover_ma5, vwap, typical_price, post_market_anomaly
                )
                SELECT 
                    d.code, d.date, d.day_id, d.open, d.high, d.low, d.close, 
                    d.volume, d.盘后volume, d.amount, 
                    a.ma5, a.ma10, a.ma20, a.ma40, a.ma60, a.turnover_ratio,
                    a.turnover_ma3 AS TA3, a.turnover_ma5 AS TA5, 
                    ROUND(d.amount / NULLIF(d.volume, 0), 4) AS CP, 
                    ROUND((d.high + d.low + d.close) / 3, 4) AS TP, 
                    ROUND(IFNULL(d.盘后volume, 0) / NULLIF(d.volume + IFNULL(d.盘后volume, 0), 0), 2) AS post_market_anomaly
                FROM 日线 d
                JOIN 日均线 a ON d.day_id = a.day_id
                WHERE d.code IN ('{codes_ud_str}')
                  AND d.date > '{max_ud_date.date()}'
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
            # 10.1 取数：新行（本次刚追加）+ 锚行（每股 date≤边界 的最后一行，只当前收踏板，不算不写）
            base = ['day_id', 'code', 'date', 'open', 'high', 'low', 'close']
            rows = db.query(
                f"SELECT {', '.join(base)} FROM User_daily "
                f"WHERE date > '{max_ud_date.date()}' AND upper_shadow IS NULL")
            if not rows:
                log("[10/10] 无新增行，跳过 9 列补算。")
            else:
                arows = db.query(
                    f"SELECT u.day_id, u.code, u.date, u.open, u.high, u.low, u.close "
                    f"FROM User_daily u "
                    f"JOIN (SELECT MAX(day_id) AS mid FROM User_daily "
                    f"      WHERE date <= '{max_ud_date.date()}' GROUP BY code) t "
                    f"ON u.day_id = t.mid")
                
                adf = pd.DataFrame(arows) # 直接转，字典的key就是列名
                adf['_new'] = 0
                
                df = pd.DataFrame(rows)
                df['_new'] = 1
                
                df = pd.concat([adf, df], ignore_index=True) \
                       .sort_values(['code', 'date'], kind='stable').reset_index(drop=True)
                df['day_id'] = df['day_id'].astype(int)
                for c in base[3:]:
                    df[c] = pd.to_numeric(df[c], errors='coerce')
                # 10.2 daily_return / amplitude（锚行已就位，新行首行 shift(1) 咬到前收）
                prev_close = df.groupby('code', sort=False)['close'].shift(1)
                rng = df['high'] - df['low']
                df['daily_return'] = ((df['close'] / prev_close - 1) * 100).round(2)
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
                sub = df.loc[todo, UPDATE_COLS + ['day_id']]
                n = len(sub)
                if n == 0:
                    log("[10/10] 9 列全为空，0 行写回。")
                else:
                    BATCH = 500
                    ids = sub['day_id'].astype(int).tolist()
                    vals = {c: [round(v, 2) if pd.notna(v) else None for v in sub[c]]
                            for c in UPDATE_COLS}
                    done = 0
                    for k in range(0, n, BATCH):
                        chunk = ids[k:k + BATCH]
                        m = len(chunk)
                        set_expr = ", ".join(
                            f"{c}=CASE day_id " + " ".join(["WHEN %s THEN %s"] * m) + f" ELSE {c} END"
                            for c in UPDATE_COLS)
                        sql = (f"UPDATE User_daily SET {set_expr} "
                               f"WHERE day_id IN ({','.join(['%s'] * m)})")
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