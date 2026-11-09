# -*- coding: utf-8 -*-
"""
Substep 3.3：微调占比输出
1. 忽略负斜率，寻找下一个更高点（复用 Substep 3.2 逻辑）。
2. 取消“日均涨幅”列。
3. 新增“占累积涨幅百分比”列，计算公式：该段涨幅 / 所有段涨幅之和 * 100%。
4. 终端打印所有段明细，以及最后的占比加总验证。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.3：计算单段涨幅占比】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 1. 提取峰值列表 (D0 作为第 0 个峰)
        peaks = [{
            "date": df.loc[0, '日期'],
            "close": df.loc[0, '收盘'],
            "idx": 0
        }]
        
        for i in range(1, len(df)):
            is_end = (i == len(df) - 1) or (df.loc[i, '波段类型'] != df.loc[i+1, '波段类型'])
            if is_end and df.loc[i, '波段类型'] == 'up':
                peaks.append({
                    "date": df.loc[i, '日期'],
                    "close": df.loc[i, '收盘'],
                    "idx": i
                })

        # 2. 寻找下一个更高点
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
                days = end_peak['idx'] - start_peak['idx']
                gain = (end_peak['close'] / start_peak['close'] - 1) * 100
                
                valid_segments.append({
                    "起点日期": start_peak['date'],
                    "终点日期": end_peak['date'],
                    "起点价": round(start_peak['close'], 2),
                    "终点价": round(end_peak['close'], 2),
                    "区间天数": days,
                    "区间涨幅": round(gain, 2)
                })
                total_gain_sum += gain
                i = j
            else:
                break

        # 3. 计算占比并打印
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {len(valid_segments)} 段")
        print(f"   {'起点':<12} | {'终点':<12} | {'区间涨幅':<8} | {'占累积涨幅比例'}")
        print(f"   {'-'*60}")
        
        ratio_sum = 0.0
        for s in valid_segments:
            ratio = (s['区间涨幅'] / total_gain_sum) * 100 if total_gain_sum > 0 else 0
            s['占累积涨幅比例'] = f"{ratio:.2f}%"
            ratio_sum += ratio
            
            print(f"   {s['起点日期']:<12} | {s['终点日期']:<12} | {s['区间涨幅']:>+7.2f}% | {ratio:>8.2f}%")
            
        print(f"   => 占比之和: {ratio_sum:.2f}% (应等于 100.00%)")

        # 4. 导出
        out_path = os.path.join(base_dir, f"{code}_step3_sub3_ratios.csv")
        pd.DataFrame(valid_segments).to_csv(out_path, index=False)
        print(f"   💾 保存至: {out_path}")

if __name__ == "__main__":
    main()
