# -*- coding: utf-8 -*-
"""sync.py —— 指标同步

role: 把本地行情文件算成指标与概要，批量写库
not_do: 不下载行情（fetch_daily）、不建表、不调度
surface: run_metrics_sync(progress_cb=None)
debt: sys.path 里写死 ~/Desktop/Marver；日期校验散在 _check_date
"""
import os
import sys
import time
import glob
import re
import pandas as pd
import numpy as np
sys.path.insert(0, os.path.expanduser("~/Desktop/Marver"))
from infra.core import db
from infra.core.paths import DATA_DIR
from datetime import datetime

def _check_date(s, where):
    """严格校验 YYYY-MM-DD（两位月/日），失败即整批终止。"""
    txt = str(s)
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", txt):
        raise ValueError(f"❌ 日期格式非法（{where}）: {s!r}，期望 YYYY-MM-DD")
    try:
        datetime.strptime(txt, "%Y-%m-%d")
    except ValueError:
        raise ValueError(f"❌ 日期非法（{where}）: {s!r}，非有效日历日")
    return txt


def run_metrics_sync(progress_cb=None):
    def log(msg):
        print(msg)
        if progress_cb: progress_cb(msg)

    def to_ts(val):
        if val is None:
            return None
        return pd.Timestamp(val)

    start_time = time.time()
    log("⏱️ 开始执行同步任务...")

    # ===== [1/10] 更新交易日 =====
    log("[1/10] 更新交易日...")
    raw_files = sorted(glob.glob(os.path.join(DATA_DIR, "raw_sina", "sina_raw_*.txt")))
    if not raw_files:
        log("      ❌ 未找到 raw_sina 文件，终止。")
        return False
    latest_raw = raw_files[-1]
    log(f"      使用文件: {os.path.basename(latest_raw)}")

    dates = set()
    with open(latest_raw, encoding="utf-8") as f:
        header = True
        for line in f:
            if header:
                header = False
                continue
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 32 and parts[31]:
                dates.add(parts[31])
    if not dates:
        log("      ❌ 文件中无有效日期，终止。")
        return False
    trade_date_str = _check_date(max(dates), "交易日.trade_date")
    exists = db.query("SELECT 1 FROM 交易日 WHERE trade_date=%s", (trade_date_str,))
    if exists:
        log(f"      ✅ 交易日已存在: {trade_date_str}")
    else:
        db.execute(
            "INSERT INTO 交易日 (trade_date, day_id) "
            "SELECT %s, IFNULL(MAX(day_id),0)+1 FROM 交易日",
            (trade_date_str,))
        log(f"      ✅ 交易日新增: {trade_date_str}")

    # ===== [2/10] 查源表白名单 =====
    log("[2/10] 查源表白名单 (日线)...")
    source_whitelist = [r['code'] for r in db.query("SELECT DISTINCT code FROM 日线")]
    log(f"      源表锁定股票: {len(source_whitelist)} 只。")

    # ===== [3/10] 新浪数据入库 日线 =====
    log("[3/10] 新浪数据入库 日线...")
    mx_rows = db.query("SELECT code, MAX(day_id) AS mx FROM 日线 GROUP BY code")
    max_map = {str(r['code']): int(r['mx']) for r in mx_rows if r['mx'] is not None}
    rows = []
    with open(latest_raw, encoding="utf-8") as f:
        header = True
        for line in f:
            if header:
                header = False
                continue
            parts = line.rstrip("\n").split("\t")
            if len(parts) < 32:
                continue
            code = parts[0].strip()
            date_str = parts[31].strip()
            if not code or not date_str:
                continue
            date_str = _check_date(date_str, f"日线.date code={code}")
            try:
                vol = float(parts[9]) if parts[9] else 0
            except ValueError:
                continue
            if vol <= 0:
                continue
            mx = max_map.get(code)
            new_seq = int(str(mx)[-4:]) + 1 if mx is not None else 1
            if code < '600000':
                day_id = int(code + str(new_seq))
            else:
                day_id = int('1' + code[1:6] + str(new_seq))
            rows.append((code, date_str,
                         parts[2] or None, parts[5] or None, parts[6] or None,
                         parts[4] or None, parts[10] or None, parts[9] or None,
                         parts[3] or None, day_id))
    if rows:
        db.execute(
            "INSERT IGNORE INTO 日线 (code, date, open, high, low, close, amount, volume, prev_close, day_id) "
            "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)",
            rows, many=True)
        log(f"      ✅ 日线入库: {len(rows)} 条")
    else:
        log("      ⚠️ 无有效行")

    # ===== [4/10] 查源表最后一天 =====
    log("[4/10] 查源表最后一天...")
    res_max_date = db.query("SELECT MAX(date) AS max_date FROM 日线")
    raw_max_daily = res_max_date[0]['max_date'] if res_max_date and res_max_date[0]['max_date'] else None
    max_daily_date = to_ts(raw_max_daily)
    log(f"      当前源表最后一天: {max_daily_date}")

    # ===== [5/10] 查概要 =====
    log("[5/10] 查概要表...")
    df_gaiyao = db.query("SELECT pcode, float_share FROM 概要", as_df=True)

    # ===== [6/10] 算日均线 =====
    log("[6/10] 计算并追加日均线...")
    try:
        res_ud = db.query("SELECT MAX(date) AS max_date FROM User_daily")
        raw_max_ud = res_ud[0]['max_date'] if res_ud and res_ud[0]['max_date'] else None
        max_ud_date = to_ts(raw_max_ud)

        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 无新数据，跳过均线计算。")
        else:
            if max_ud_date:
                date_filter = "AND date > %s"
                date_params = (max_ud_date.date(),)
            else:
                date_filter = ""
                date_params = None
            new_stocks_query = f"SELECT DISTINCT code FROM 日线 WHERE 1=1 {date_filter}"
            new_codes = [r['code'] for r in db.query(new_stocks_query, date_params)]

            if new_codes:
                ph = ",".join(["%s"] * len(new_codes))
                df = db.query(
                    f"SELECT day_id, code, date, high, low, close, volume FROM 日线 "
                    f"WHERE code IN ({ph}) ORDER BY code, date ASC",
                    new_codes, as_df=True)
                df = df.groupby('code').tail(100).reset_index(drop=True)
                df = df.merge(df_gaiyao, left_on='code', right_on='pcode', how='left')
                num_cols = ['high', 'low', 'close', 'volume', 'float_share']
                for c in num_cols:
                    if c in df.columns:
                        df[c] = pd.to_numeric(df[c], errors='coerce')

                from algorithm.calculators.indicators.daily_indicators import (
                    _turnover_ratio, _typical_price, _daily_return, _amplitude,
                    _ma5, _ma10, _ma20, _ma40, _ma60,
                    _turnover_ma3, _turnover_ma5, _turnover_vs_dod, _turnover_vs_ma5
                )
                
                # 基础指标
                df = _turnover_ratio(df)
                df = _typical_price(df)
                df = _daily_return(df)
                df = _amplitude(df)
                
                # 均线组
                df = _ma5(df)
                df = _ma10(df)
                df = _ma20(df)
                df = _ma40(df)
                df = _ma60(df)
                
                # 换手率均线组
                df = _turnover_ma3(df)
                df = _turnover_ma5(df)
                df = _turnover_vs_dod(df)
                df = _turnover_vs_ma5(df)

                df_insert = df[pd.to_datetime(df['date']) > max_ud_date] if max_ud_date else df

                if not df_insert.empty:
                    df_insert = df_insert.rename(columns={'MA5':'ma5','MA10':'ma10','MA20':'ma20','MA40':'ma40','MA60':'ma60'})
                    cols = ['day_id', 'ma5', 'ma10', 'ma20', 'ma40', 'ma60', 'turnover_ratio', 'turnover_ma3', 'turnover_ma5']
                    db.execute("INSERT IGNORE INTO 日均线 (day_id, ma5, ma10, ma20, ma40, ma60, turnover_ratio, turnover_ma3, turnover_ma5) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)", df_insert[cols].values.tolist(), many=True)
                    log(f"      ✅ 日均线追加 {len(df_insert)} 行。")
    except Exception as e:
        log(f"      ❌ 日均线更新失败: {e}")
        return False

    # ===== [7/10] 用户白名单 =====
    log("[7/10] 查用户表白名单 (User_daily)...")
    user_whitelist = [r['code'] for r in db.query("SELECT DISTINCT code FROM User_daily")]
    log(f"      🚨 当前白名单数量: {len(user_whitelist)} 只")

    # ===== [8/10] 准备拼装 =====
    log("[8/10] 准备拼装数据...")

    # ===== [9/10] 追加宽表 =====
    log("[9/10] 追加数据到宽表 User_daily...")
    try:
        if not max_daily_date or (max_ud_date and max_daily_date <= max_ud_date):
            log("      ✅ 宽表无需新增数据。")
        else:
            if not user_whitelist:
                log("      ⚠️ 用户白名单为空，跳过宽表追加。")
            else:
                ph = ",".join(["%s"] * len(user_whitelist))
                sql_sync = f"""
                    INSERT IGNORE INTO User_daily (
                        code, date, day_id, open, high, low, close,
                        volume, post_volume, amount,
                        ma5, ma10, ma20, ma40, ma60, turnover_ratio,
                        turnover_ma3, turnover_ma5, vwap, typical_price, post_market_anomaly
                    )
                    SELECT
                        d.code, d.date, d.day_id, d.open, d.high, d.low, d.close,
                        d.volume, d.post_volume, d.amount,
                        a.ma5, a.ma10, a.ma20, a.ma40, a.ma60, a.turnover_ratio,
                        a.turnover_ma3 AS TA3, a.turnover_ma5 AS TA5,
                        ROUND(d.amount / NULLIF(d.volume, 0), 4) AS CP,
                        ROUND((d.high + d.low + d.close) / 3, 4) AS TP,
                        ROUND(IFNULL(d.post_volume, 0) / NULLIF(d.volume + IFNULL(d.post_volume, 0), 0), 2) AS post_market_anomaly
                    FROM 日线 d
                    JOIN 日均线 a ON d.day_id = a.day_id
                    WHERE d.code IN ({ph})
                      AND d.date > %s
                """
                inserted = db.execute(sql_sync, (*user_whitelist, max_ud_date.date()))
                log(f"      ✅ 宽表追加成功: {inserted} 行。")
    except Exception as e:
        log(f"      ❌ 宽表追加失败: {e}")
        return False

    # ===== [10/10] 补算 K线 + 四价 =====
    from algorithm.calculators.indicators.daily_indicators import _daily_return, _amplitude
    from algorithm.calculators.indicators.kline import (
        _gap, _upper_shadow, _upper_shadow_ratio, _lower_shadow, _lower_shadow_ratio,
        _body_change, _body_change_ratio, _high_pct, _low_pct
    )
    UPDATE_COLS = ['daily_return', 'amplitude', 'gap', 'upper_shadow', 'upper_shadow_ratio',
                   'lower_shadow', 'lower_shadow_ratio', 'body_change', 'body_change_ratio',
                   'open_pct', 'close_pct', 'high_pct', 'low_pct']
    try:
        if not max_ud_date:
            log("[10/10] 宽表无历史基准，跳过 9 列补算。")
        else:
            base = ['day_id', 'code', 'date', 'open', 'high', 'low', 'close']
            rows = db.query(
                f"SELECT {', '.join(base)} FROM User_daily "
                f"WHERE date > %s AND upper_shadow IS NULL",
                (max_ud_date.date(),))
            if not rows:
                log("[10/10] 无新增行，跳过 9 列补算。")
            else:
                arows = db.query(
                    f"SELECT u.day_id, u.code, u.date, u.open, u.high, u.low, u.close "
                    f"FROM User_daily u "
                    f"JOIN (SELECT MAX(day_id) AS mid FROM User_daily "
                    f"      WHERE date <= %s GROUP BY code) t "
                    f"ON u.day_id = t.mid",
                    (max_ud_date.date(),))
                adf = pd.DataFrame(arows)
                adf['_new'] = 0
                df = pd.DataFrame(rows)
                df['_new'] = 1
                df = pd.concat([adf, df], ignore_index=True) \
                       .sort_values(['code', 'date'], kind='stable').reset_index(drop=True)
                df['day_id'] = df['day_id'].astype(int)
                for c in base[3:]:
                    df[c] = pd.to_numeric(df[c], errors='coerce')
                df = _daily_return(df, overwrite=True)
                df = _amplitude(df, overwrite=True)
                for _f in (_gap, _upper_shadow, _upper_shadow_ratio,
                           _lower_shadow, _lower_shadow_ratio,
                           _body_change, _body_change_ratio,
                           _high_pct, _low_pct):
                    df = _f(df, overwrite=True)
                df['open_pct']  = df['gap']
                df['close_pct'] = df['daily_return']
                df = df[df['_new'] == 1].drop(columns='_new').reset_index(drop=True)
                LIMIT = 999.99
                bad_cell = df[UPDATE_COLS].abs() > LIMIT
                if bool(bad_cell.any(axis=1).any()):
                    log(f" ⚠️ 异常值 {int(bad_cell.any(axis=1).sum())} 行 / {int(bad_cell.values.sum())} 格（|值| 超 ±{LIMIT}，源=脏OHLC），跳过不写。")
                    df[UPDATE_COLS] = df[UPDATE_COLS].mask(bad_cell)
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