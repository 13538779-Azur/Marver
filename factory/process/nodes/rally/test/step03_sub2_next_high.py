# -*- coding: utf-8 -*-
"""
Substep 3.2：忽略负斜率，寻找下一个更高点
1. 提取所有的峰值点。
2. 两层循环：从当前起点出发，向后找第一个高于起点的峰值。
3. 如果找到了，记录这一段（起点到终点），并将终点作为新的起点。
4. 算出的所有段都是正斜率，且首尾相连。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.2：忽略回撤，寻找下一个更高点】")
    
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

        # 2. 两层循环寻找下一个更高点
        valid_segments = []
        i = 0
        total_compounded_gain = 0.0
        
        while i < len(peaks) - 1:
            start_peak = peaks[i]
            j = i + 1
            
            # 往后找第一个高于起点的
            while j < len(peaks):
                if peaks[j]['close'] > start_peak['close']:
                    break
                j += 1
                
            if j < len(peaks):
                # 找到了更高的点
                end_peak = peaks[j]
                days = end_peak['idx'] - start_peak['idx']
                gain = (end_peak['close'] / start_peak['close'] - 1) * 100
                daily_avg = gain / days if days > 0 else 0
                
                valid_segments.append({
                    "起点日期": start_peak['date'],
                    "终点日期": end_peak['date'],
                    "起点价": round(start_peak['close'], 2),
                    "终点价": round(end_peak['close'], 2),
                    "区间天数": days,
                    "区间涨幅": round(gain, 2),
                    "日均涨幅": round(daily_avg, 2)
                })
                
                # 累乘计算总涨幅
                total_compounded_gain = (1 + total_compounded_gain / 100) * (1 + gain / 100) * 100 - 100
                
                # 起点跳到终点
                i = j
            else:
                # 后面没有更高的了，结束
                break

        # 3. 终端打印
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 找到 {len(valid_segments)} 段纯主升")
        print(f"   {'起点':<12} | {'终点':<12} | {'起点价':<8} | {'终点价':<8} | {'天数':<4} | {'区间涨幅':<8} | {'日均涨幅'}")
        print(f"   {'-'*85}")
        
        total_gain_sum = 0.0
        for s in valid_segments:
            print(f"   {s['起点日期']:<12} | {s['终点日期']:<12} | {s['起点价']:<8.2f} | {s['终点价']:<8.2f} | {s['区间天数']:>4} | {s['区间涨幅']:>+7.2f}% | {s['日均涨幅']:>+7.2f}%")
            total_gain_sum += s['区间涨幅']
            
        print(f"   => 区间涨幅之和: {total_gain_sum:.2f}% | 复利总涨幅: {total_compounded_gain:.2f}%")

        # 4. 导出
        out_path = os.path.join(base_dir, f"{code}_step3_sub2_nexthigh.csv")
        pd.DataFrame(valid_segments).to_csv(out_path, index=False)

if __name__ == "__main__":
    main()
