# -*- coding: utf-8 -*-
"""
第一步：宏观前置与基准值计算
1. 数据源：User_daily
2. 锚点锁定：调用官方算子 node_find_d0 与 node_find_d5
3. 基准计算：累积涨幅、日均涨幅
"""
import sys, os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../..")))

import pandas as pd
from infra.core import db
from factory.process.nodes.anchors import node_find_d0, node_find_d5

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def get_stock_df(code):
    sql = f"SELECT * FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC"
    df = db.query(sql, as_df=True)
    if df is None or df.empty: return None
    for col in ['开盘', '最高', '最低', '收盘', 'MA60', 'MA5', 'daily_return']:
        if col in df.columns:
            df[col] = pd.to_numeric(df[col], errors='coerce')
    return df

def main():
    out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    os.makedirs(out_dir, exist_ok=True)

    print("🚀 执行【第一步：宏观前置与基准值】")
    
    for code in STOCKS:
        df = get_stock_df(code)
        if df is None: continue
        
        # 调用官方算子
        context = {"df": df}
        res_d0 = node_find_d0(context, params={})
        if not res_d0 or not res_d0.get("has_d0"): continue
        context["d0_idx"] = res_d0["d0_idx"]
        
        res_d5 = node_find_d5(context, params={})
        if not res_d5 or not res_d5.get("has_d5"): continue

        # 截取 D0~D5 区间
        d0_pos = df.index.get_loc(res_d0["d0_idx"])
        d5_pos = df.index.get_loc(res_d5["d5_idx"])
        seg = df.iloc[d0_pos:d5_pos+1].copy().reset_index(drop=True)
        
        # 计算基准值
        start_close = float(seg.iloc[0]['收盘'])
        end_close = float(seg.iloc[-1]['收盘'])
        total_days = len(seg) - 1
        
        total_gain = (end_close / start_close - 1) * 100
        daily_avg = total_gain / total_days if total_days > 0 else 0.0
        
        print(f"\n=============================================")
        print(f"📊 {code} | D0: {seg.iloc[0]['日期']} | D5: {seg.iloc[-1]['日期']}")
        print(f"   [宏观基准值]")
        print(f"   累积涨幅: {total_gain:.2f}%")
        print(f"   总天数: {total_days} 天")
        print(f"   日均涨幅: {daily_avg:.2f}%")
        
        # 导出基础数据
        out_df = seg[['日期', '收盘', 'daily_return']].copy()
        csv_path = os.path.join(out_dir, f"{code}_step1_baseline.csv")
        out_df.to_csv(csv_path, index=False)
        print(f"   💾 已保存: {csv_path}")

if __name__ == "__main__":
    main()
