# -*- coding: utf-8 -*-
"""
第3步 - Substep 3.1：提取相邻峰值及斜率计算
1. 读取 step2 生成的客观波段 CSV。
2. 提取所有的峰值点：D0（视为起点峰）+ 所有 up 波段的终点。
3. 只计算【相邻】两个峰值之间的：天数、区间涨幅、日均涨幅（斜率）。
4. 输出为新的 CSV，终端同步打印结果。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Substep 3.1：相邻峰值斜率计算】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        if not os.path.exists(csv_path):
            print(f"❌ 找不到: {csv_path}")
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 1. 提取峰值点列表
        # D0 作为第 0 个峰
        peaks = []
        peaks.append({
            "date": df.loc[0, '日期'],
            "close": df.loc[0, '收盘'],
            "idx": 0
        })
        
        # 遍历找 up 波段终点
        for i in range(1, len(df)):
            is_end = (i == len(df) - 1) or (df.loc[i, '波段类型'] != df.loc[i+1, '波段类型'])
            if is_end and df.loc[i, '波段类型'] == 'up':
                peaks.append({
                    "date": df.loc[i, '日期'],
                    "close": df.loc[i, '收盘'],
                    "idx": i
                })

        # 2. 计算相邻峰值之间的斜率
        peak_segments = []
        for i in range(1, len(peaks)):
            prev_p = peaks[i-1]
            curr_p = peaks[i]
            
            days = curr_p['idx'] - prev_p['idx']
            if days <= 0: continue
                
            gain = (curr_p['close'] / prev_p['close'] - 1) * 100
            daily_avg = gain / days
            
            peak_segments.append({
                "起点日期": prev_p['date'],
                "终点日期": curr_p['date'],
                "起点价": round(prev_p['close'], 2),
                "终点价": round(curr_p['close'], 2),
                "区间天数": days,
                "区间涨幅": round(gain, 2),
                "日均涨幅(斜率)": round(daily_avg, 2)
            })

        # 3. 终端打印
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 共 {len(peak_segments)} 段相邻峰值")
        print(f"   {'起点':<12} | {'终点':<12} | {'起点价':<8} | {'终点价':<8} | {'天数':<4} | {'区间涨幅':<8} | {'日均涨幅'}")
        print(f"   {'-'*85}")
        
        for s in peak_segments:
            print(f"   {s['起点日期']:<12} | {s['终点日期']:<12} | {s['起点价']:<8.2f} | {s['终点价']:<8.2f} | {s['区间天数']:>4} | {s['区间涨幅']:>+7.2f}% | {s['日均涨幅(斜率)']:>+7.2f}%")

        # 4. 导出
        out_path = os.path.join(base_dir, f"{code}_step3_sub1_peaks.csv")
        pd.DataFrame(peak_segments).to_csv(out_path, index=False)
        print(f"   💾 保存至: {out_path}")

if __name__ == "__main__":
    main()
