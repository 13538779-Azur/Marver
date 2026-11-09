# -*- coding: utf-8 -*-
"""
Substep 3.8：帕累托截断 vs 基尼系数
1. 读取各段涨幅占比。
2. 按降序排列，计算前 3 段的占比之和（Top-3 帕累托贡献）。
3. 计算基尼系数（Gini），不受段数影响的无量纲指标（0=绝对平均，1=极度集中）。
"""
import sys, os
import pandas as pd
import numpy as np

STOCKS = ['002900', '002141', '002212', '603823']

def calc_gini(x):
    """计算基尼系数"""
    x = np.sort(x) # 升序
    n = len(x)
    if n == 0 or np.sum(x) == 0:
        return 0.0
    index = np.arange(1, n + 1)
    # Gini 公式
    return np.sum((2 * index - n - 1) * x) / (n * np.sum(x))

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.8：帕累托截断 vs 基尼系数】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if df.empty: continue
        
        # 提取占比并转为小数
        ratios = df['占累积涨幅比例'].str.replace('%', '').astype(float).values / 100.0
        
        # 1. 帕累托：降序排列，取 Top-3
        sorted_ratios = np.sort(ratios)[::-1]
        top3_sum = np.sum(sorted_ratios[:3]) if len(sorted_ratios) >= 3 else np.sum(sorted_ratios)
        
        # 2. 基尼系数
        gini = calc_gini(ratios)
        
        results.append({
            "股票代码": code,
            "总段数": len(ratios),
            "Top3贡献率": f"{top3_sum*100:.2f}%",
            "基尼系数 (集中度)": f"{gini:.4f}"
        })
        
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {len(ratios)} 段")
        print(f"   🔝 Top-3 贡献率 (帕累托): {top3_sum*100:.2f}%")
        print(f"   🧮 基尼系数 (Gini):      {gini:.4f}")

    if results:
        out_path = os.path.join(base_dir, "rally_pareto_gini_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
