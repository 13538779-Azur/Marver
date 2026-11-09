# -*- coding: utf-8 -*-
"""
第3步：遍历所有高点，计算以 D0 为起点的累积涨幅和日均涨幅
1. 读取 step2 数据。
2. D0 的收盘价为基准。
3. 遍历找到所有 up 波段终点。
4. 累积涨幅 = (该点收盘 / D0收盘 - 1) * 100
5. 日均涨幅 = 累积涨幅 / (该点距离D0的天数)
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【Step3_New：计算真实空间涨幅】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        if not os.path.exists(csv_path):
            continue
            
        df = pd.read_csv(csv_path)
        
        # 初始化列
        df['D0起累积涨幅'] = None
        df['D0起日均涨幅'] = None
        
        d0_close = df.loc[0, '收盘']
        
        # 遍历找 up 波段终点
        for i in range(1, len(df)):
            is_end = (i == len(df) - 1) or (df.loc[i, '波段类型'] != df.loc[i+1, '波段类型'])
            if is_end and df.loc[i, '波段类型'] == 'up':
                curr_close = df.loc[i, '收盘']
                # 真实空间涨幅
                accum_gain = (curr_close / d0_close - 1) * 100
                # 日均
                daily_gain = accum_gain / i if i > 0 else 0.0
                
                df.loc[i, 'D0起累积涨幅'] = round(accum_gain, 2)
                df.loc[i, 'D0起日均涨幅'] = round(daily_gain, 2)
                
        out_path = os.path.join(base_dir, f"{code}_step3_new_peaks.csv")
        df.to_csv(out_path, index=False)
        print(f"✅ {code} 完成 | 保存至: {out_path}")

if __name__ == "__main__":
    main()
