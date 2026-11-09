# -*- coding: utf-8 -*-
"""
Step 3 - Substep 3.6：合并版（单段涨幅占比 + 统计学拆解 + 去长尾指标）
1. 寻找下一个更高点，切出只包含正涨幅的段。
2. 计算每段的涨幅占比。
3. 补充长尾统计：低于中位数的段视为"长尾/碎浪"，统计长尾段数和它们贡献的涨幅。
4. 输出所有结构特征（极端度、去长尾情况）。
"""
import sys, os
import pandas as pd
import numpy as np

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.6：结构特征与去长尾统计】")
    results = []

    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 1. 寻找下一个更高点
        peaks = [{"date": df.loc[0, '日期'], "close": df.loc[0, '收盘'], "idx": 0}]
        for i in range(1, len(df)):
            is_end = (i == len(df) - 1) or (df.loc[i, '波段类型'] != df.loc[i+1, '波段类型'])
            if is_end and df.loc[i, '波段类型'] == 'up':
                peaks.append({"date": df.loc[i, '日期'], "close": df.loc[i, '收盘'], "idx": i})

        valid_segments = []
        i = 0
        total_gain_sum = 0.0
        
        while i < len(peaks) - 1:
            start_peak = peaks[i]
            j = i + 1
            while j < len(peaks):
                if peaks[j]['close'] > start_peak['close']:
                    break
                j += 1
                
            if j < len(peaks):
                end_peak = peaks[j]
                gain = (end_peak['close'] / start_peak['close'] - 1) * 100
                valid_segments.append(gain)
                total_gain_sum += gain
                i = j
            else:
                break

        if not valid_segments:
            continue

        # 2. 计算占比、平均、中位
        ratios = np.array(valid_segments) / total_gain_sum * 100
        mean_val = np.mean(ratios)
        median_val = np.median(ratios)
        max_val = np.max(ratios)
        
        # 3. 去长尾指标：低于中位数的段视为"长尾"
        long_tail_mask = ratios < median_val
        long_tail_count = np.sum(long_tail_mask)
        total_count = len(ratios)
        
        long_tail_ratio_count = (long_tail_count / total_count) * 100  # 长尾段数占比
        long_tail_ratio_gain = np.sum(ratios[long_tail_mask])         # 长尾贡献的涨幅占比
        
        # 核心比值
        max_div_median = max_val / median_val if median_val > 0 else 0
        max_div_mean = max_val / mean_val if mean_val > 0 else 0

        results.append({
            "股票代码": code,
            "总段数": total_count,
            "最大占比": f"{max_val:.2f}%",
            "中位数占比": f"{median_val:.2f}%",
            "最大值/中位数(极端度)": f"{max_div_median:.2f}",
            "长尾段数占比": f"{long_tail_ratio_count:.2f}%",
            "长尾涨幅贡献": f"{long_tail_ratio_gain:.2f}%"
        })
        
        # 终端打印
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {total_count} 段")
        print(f"   📈 最大占比: {max_val:.2f}% | 中位数占比: {median_val:.2f}%")
        print(f"   ⚖️ 极端度 (最大/中位): {max_div_median:.2f}")
        print(f"   ✂️ 去长尾: 低于中位数的有 {long_tail_count} 段 (占总段数 {long_tail_ratio_count:.2f}%)")
        print(f"   ✂️ 长尾仅贡献了 {long_tail_ratio_gain:.2f}% 的涨幅")

    # 4. 汇总保存
    if results:
        out_path = os.path.join(base_dir, "rally_structural_metrics.csv")
        pd.DataFrame(results).to_csv(out_path, index=False)
        print(f"\n✅ 汇总结果已保存至: {out_path}")

if __name__ == "__main__":
    main()
