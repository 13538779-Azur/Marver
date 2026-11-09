# -*- coding: utf-8 -*-
"""
第5步：寻找不同起点的“到峰顶”累积涨幅与日均涨幅
1. 找到 step4 中确立的“峰顶”行。
2. 从 D0 以及峰顶之前每一个“下跌波段的终点（谷底）”作为起算点。
3. 计算这些起算点到峰顶的累积涨幅（预期递减）和日均涨幅（预期递增）。
4. 峰值点不动，峰值点之后不计算。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Step5_New：回溯不同起点到峰顶的收益】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step4_top.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        
        # 新增列
        df['距峰顶累积涨幅'] = None
        df['距峰顶日均涨幅'] = None
        
        # 1. 寻找峰顶
        top_rows = df[df['形态判定'] == '🌟 峰顶']
        if top_rows.empty:
            print(f"⚠️ {code} 未找到峰顶")
            continue
            
        peak_idx = top_rows.index[0]
        peak_close = df.loc[peak_idx, '收盘']
        
        print(f"\n📊 {code} | 峰顶日期: {df.loc[peak_idx, '日期']} | 峰顶收盘: {peak_close:.2f}")
        print(f"   {'起算点日期':<12} | {'起点价':<8} | {'到峰顶天数':<6} | {'距峰顶累积涨幅':<10} | {'距峰顶日均涨幅'}")
        print(f"   {'-'*75}")
        
        # 2. 遍历峰顶之前的每一个起算点
        for i in range(peak_idx):
            # 判断是否作为起算点：D0 或者是 down 波段的最后一天
            is_base = False
            if i == 0:
                is_base = True
            else:
                # 如果是down波段的最后一天
                is_end = (i == len(df) - 1) or (df.loc[i, '波段类型'] != df.loc[i+1, '波段类型'])
                if is_end and df.loc[i, '波段类型'] == 'down':
                    is_base = True
                    
            if is_base:
                base_close = df.loc[i, '收盘']
                days = peak_idx - i
                
                accum_gain = (peak_close / base_close - 1) * 100
                daily_gain = accum_gain / days if days > 0 else 0.0
                
                df.loc[i, '距峰顶累积涨幅'] = round(accum_gain, 2)
                df.loc[i, '距峰顶日均涨幅'] = round(daily_gain, 2)
                
                # 终端同步输出
                print(f"   {df.loc[i, '日期']:<12} | {base_close:<8.2f} | {days:<12} | {accum_gain:>+8.2f}% | {daily_gain:>+8.2f}%")

        # 3. 保存
        out_path = os.path.join(base_dir, f"{code}_step5_rolling.csv")
        df.to_csv(out_path, index=False)
        print(f"   💾 保存至: {out_path}")

if __name__ == "__main__":
    main()
