# -*- coding: utf-8 -*-
"""
Substep 3.8：核心五指标提取
1. 读取各段涨幅占比。
2. 计算 Top1 (主导度)、Top3 (帕累托)、Top5 (长尾)。
3. 计算 Top3/Top1 和 Top5/Top3 的接力比值。
4. 容错处理：若总段数 < 3 或 < 5，取实际存在的所有段。
"""
import sys, os
import pandas as pd
import numpy as np

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.8：五指标提取】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if df.empty: continue
        
        # 提取占比并转为小数
        ratios = df['占累积涨幅比例'].str.replace('%', '').astype(float).values / 100.0
        
        # 降序排列
        sorted_ratios = np.sort(ratios)[::-1]
        
        # 动态截断：若段数不够，就用实际段数
        n = len(sorted_ratios)
        top1 = sorted_ratios[0] if n >= 1 else 0
        top3 = np.sum(sorted_ratios[:min(3, n)])
        top5 = np.sum(sorted_ratios[:min(5, n)])
        
        # 计算接力比值 (防止除以0)
        r_3_1 = top3 / top1 if top1 > 0 else 0
        r_5_3 = top5 / top3 if top3 > 0 else 0
        
        results.append({
            "股票代码": code,
            "段数": n,
            "Top1占比": f"{top1*100:.2f}%",
            "Top3占比": f"{top3*100:.2f}%",
            "Top5占比": f"{top5*100:.2f}%",
            "Top3/Top1": f"{r_3_1:.4f}",
            "Top5/Top3": f"{r_5_3:.4f}"
        })
        
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {n} 段")
        print(f"   🎯 Top1 占比: {top1*100:.2f}%")
        print(f"   🎯 Top3 占比: {top3*100:.2f}%")
        print(f"   🎯 Top5 占比: {top5*100:.2f}%")
        print(f"   🔗 Top3 / Top1 接力: {r_3_1:.4f}")
        print(f"   🔗 Top5 / Top3 接力: {r_5_3:.4f}")

    if results:
        out_path = os.path.join(base_dir, "rally_five_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
