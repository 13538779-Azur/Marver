# -*- coding: utf-8 -*-
"""
Substep 3.9：时间维度特征提取
1. 读取 Substep 3.3 的各段数据（已包含天数）。
2. 打印每一段的具体天数。
3. 计算总天数、平均段天数。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.9：时间维度天数拆解】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if df.empty: continue
        
        days_list = df['区间天数'].tolist()
        total_days = sum(days_list)
        num_segments = len(days_list)
        avg_days = total_days / num_segments if num_segments > 0 else 0
        
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {num_segments} 段 | 总天数: {total_days} 天 | 平均每段: {avg_days:.2f} 天")
        
        for idx, row in df.iterrows():
            print(f"   段{idx+1:02d}: {row['起点日期']} ~ {row['终点日期']} | 天数: {row['区间天数']:>2} 天 | 涨幅: {row['区间涨幅']:>+6.2f}%")

        results.append({
            "股票代码": code,
            "总段数": num_segments,
            "总天数": total_days,
            "平均段天数": round(avg_days, 2),
            "各段天数": str(days_list)
        })

    if results:
        out_path = os.path.join(base_dir, "rally_time_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
