# -*- coding: utf-8 -*-
"""
Substep 3.7：零参数纯数学指标 (HHI & 香农熵)
1. 读取各段占比数据。
2. 计算 HHI (赫芬达尔指数)：各段占比平方和。越大越集中(单极)，越小越均匀(箱体)。
3. 计算 归一化香农熵：越小越集中(单极)，越大越均匀(箱体/慢牛)。
"""
import sys, os
import pandas as pd
import numpy as np

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.7：零参数数学指标计算】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if df.empty: continue
        
        # 提取占比并归一化 (确保和为1)
        ratios = df['占累积涨幅比例'].str.replace('%', '').astype(float) / 100.0
        ratios = ratios / ratios.sum() 
        n = len(ratios)
        
        # 1. HHI (赫芬达尔指数)
        hhi = np.sum(ratios ** 2)
        
        # 2. 香农熵
        entropy = -np.sum(ratios * np.log(ratios))
        max_entropy = np.log(n) if n > 1 else 1
        norm_entropy = entropy / max_entropy if max_entropy > 0 else 0
        
        results.append({
            "股票代码": code,
            "段数(n)": n,
            "HHI (越大越单极)": f"{hhi:.4f}",
            "归一化熵 (越小越单极)": f"{norm_entropy:.4f}"
        })
        
        print(f"\n📊 股票代码: {code} | 共 {n} 段")
        print(f"   🧮 HHI (赫芬达尔): {hhi:.4f}")
        print(f"   🧮 归一化熵 (香农): {norm_entropy:.4f}")

    if results:
        out_path = os.path.join(base_dir, "rally_math_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
