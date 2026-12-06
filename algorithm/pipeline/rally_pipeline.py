# -*- coding: utf-8 -*-
"""Rally 次级调度器

role: Rally 次级调度器：按股票取用户日线，依次跑 baseline → zigzag → high_structure → peak_correction 四步
not_do: 不取源数据（db 提供）、不做算法内部计算（各 step 自算）、不写盘、不调度 DAG
surface: get_stock_df(code) / run_rally_pipeline()
debt: 股票清单写死（STOCKS 7 只）；import 指向 calculators.operate.rally，靠 sys.path 注入，仓内同名包是否成立未核
"""
import sys, os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../..")))
import pandas as pd
from infra.core import db
from calculators.operate.rally import step01_baseline_extract, step02_zigzag, step03_high_structure, step04_peak_correction

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def get_stock_df(code):
    sql = f"SELECT * FROM User_daily WHERE code = '{code}' ORDER BY date ASC"
    df = db.query(sql, as_df=True)
    if df is None or df.empty: return None
    # 顺便将需要用到的列转为数值
    for col in ['open', 'high', 'low', 'close', 'ma60', 'ma5', 'daily_return']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')
    return df

def run_rally_pipeline():
    print("🚀 启动 Rally 结构加工调度器")
    for code in STOCKS:
        df = get_stock_df(code)
        if df is None: continue
        context = {"df": df, "code": code}

        context = step01_baseline_extract.run(context)
        if not context.get("baseline"): continue

        context = step02_zigzag.run(context)
        context = step03_high_structure.run(context)
        context = step04_peak_correction.run(context)

        print(f"\n=============================================")
        print(f"📊 {code}")
        
        p = context.get("peak_info", {})
        if not p:
            print("   ❌ 未找到主浪顶")
            continue
            
        mrs = p["max_return_segment"]
        op = p["original_peak"]
        mc = p["main_check"]
        aux = p["aux_check_2_3"]
        m = p["merged_rally_stage"]
        
        print(f"   [最大涨幅段] {mrs['start_date']} ~ {mrs['end_date']} | 涨幅: {mrs['return']}% | 日均: {mrs['daily']}%")
        print(f"   [原始高点] {op['date']} | 收盘价: {op['close']}")
        print(f"   [主验证] 累计日均({mc['daily_to_peak']}%) > 总体日均({mc['overall_daily_avg']}%) ? -> {'✅ 是' if mc['is_valid'] else '❌ 否'}")
        
        if aux:
            print(f"   [辅助验证] 2/3涨幅下日均最高日: {aux['date']} (日均: {aux['daily']:.2f}%)")
        
        print(f"   [合并后主升段] {m['start_date']} ~ {m['end_date']} | 总天数: {m['days']} | 总涨幅: {m['return']}% | 日均: {m['daily']}%")
        print(f"   [停止原因] 左侧: {m['left_stop']} | 右侧: {m['right_stop']}")

if __name__ == "__main__":
    run_rally_pipeline()
