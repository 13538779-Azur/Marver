# -*- coding: utf-8 -*-
"""
Substep 3.4：结构特征提取（主导度与相对位置）
1. 读取 Substep 3.3 的占比数据。
2. 计算【最大段占比】（单极主导度）。
3. 计算【各段占比方差】（均匀度/箱体度）。
4. 寻找最大涨幅段，计算其时间中点在全段行情中的相对位置。
5. 终端打印三大指标，并保存 CSV。
"""
import sys, os
import pandas as pd
import numpy as np

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.4：结构特征提取】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if df.empty: continue
        
        # 1. 提取占比并转为 float
        ratios = df['占累积涨幅比例'].str.replace('%', '').astype(float) / 100.0
        
        # 2. 最大段占比
        max_ratio = ratios.max()
        
        # 3. 方差
        variance = ratios.var()
        
        # 4. 相对位置计算
        # 找到最大占比的索引
        max_idx = ratios.idxmax()
        max_seg = df.loc[max_idx]
        
        # 累计前面所有段的天数
        days_before = df.loc[:max_idx-1, '区间天数'].sum() if max_idx > 0 else 0
        max_seg_days = max_seg['区间天数']
        
        # 最大段的中点天数
        midpoint_days = days_before + (max_seg_days / 2)
        
        # 全段总天数
        total_days = df['区间天数'].sum()
        
        # 相对位置 (%)
        time_pos = (midpoint_days / total_days) * 100 if total_days > 0 else 0
        
        results.append({
            "股票代码": code,
            "最大段占比": f"{max_ratio:.2%}",
            "占比方差": f"{variance:.4f}",
            "最大段起点": max_seg['起点日期'],
            "最大段终点": max_seg['终点日期'],
            "最大段时间中点位置": f"{time_pos:.1f}%"
        })
        
        print(f"\n=============================================")
        print(f"📊 股票代码: {code}")
        print(f"   🎯 最大段占比: {max_ratio:.2%}")
        print(f"   📊 占比方差: {variance:.4f} (越小越均匀/箱体)")
        print(f"   📍 最大段位于: {max_seg['起点日期']} ~ {max_seg['终点日期']}")
        print(f"   ⏱️ 相对位置: {time_pos:.1f}% (时间中点)")

    # 5. 汇总保存
    if results:
        out_path = os.path.join(base_dir, "rally_structure_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
