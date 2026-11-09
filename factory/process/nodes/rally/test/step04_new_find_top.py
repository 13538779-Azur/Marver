# -*- coding: utf-8 -*-
"""
第4步：寻找唯一的“峰顶”
1. 读取 step3 数据。
2. 获取最大累积涨幅，并筛选出 >= 最大涨幅 2/3 的候选高点。
3. 在候选中找出日均涨幅最高的那一天，标记为【🌟 峰顶】。
4. 终端打印所有高点明细，并高亮峰顶。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Step4：寻找唯一峰顶】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_new_peaks.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        
        # 初始化形态判定列
        df['形态判定'] = None
        
        # 提取所有高点
        valid_peaks = df[df['D0起累积涨幅'].notna()]
        if valid_peaks.empty:
            continue
            
        max_gain = valid_peaks['D0起累积涨幅'].max()
        threshold = max_gain * (2 / 3)
        
        # 找日均最高的
        candidates = valid_peaks[valid_peaks['D0起累积涨幅'] >= threshold]
        if candidates.empty:
            continue
            
        best_idx = candidates['D0起日均涨幅'].idxmax()
        df.loc[best_idx, '形态判定'] = '🌟 峰顶'
        
        print(f"\n=============================================")
        print(f"📊 股票代码: {code} | 最大涨幅: {max_gain:.2f}% | 2/3门槛: {threshold:.2f}%")
        print(f"   {'日期':<12} | {'收盘价':<8} | {'累积涨幅':<10} | {'日均涨幅':<8} | {'状态'}")
        print(f"   {'-'*75}")
        
        for idx, row in valid_peaks.iterrows():
            date = row['日期']
            close = row['收盘']
            accum_gain = row['D0起累积涨幅']
            daily_gain = row['D0起日均涨幅']
            
            status = ""
            if idx == best_idx:
                status = "🌟 峰顶 (唯一)"
            elif accum_gain >= threshold:
                status = "  (候选)"
                
            print(f"   {date:<12} | {close:<8.2f} | {accum_gain:>+8.2f}% | {daily_gain:>+8.2f}% | {status}")

        # 保存
        out_path = os.path.join(base_dir, f"{code}_step4_top.csv")
        df.to_csv(out_path, index=False)

if __name__ == "__main__":
    main()
