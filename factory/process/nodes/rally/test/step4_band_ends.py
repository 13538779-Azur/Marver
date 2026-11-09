# -*- coding: utf-8 -*-
"""
第4步：追加波段终点极值
1. 读取第3步的波段数据。
2. 新建两列：波段终点_Up、波段终点_Down。
3. 遍历每个波段（ID>0），找到其最后一天。
4. 若波段类型为 up，将该日收盘价填入【波段终点_Up】；若为 down，填入【波段终点_Down】。
5. 保存为 step4 CSV。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【第4步：追加波段终点极值】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step3_fixed.csv")
        if not os.path.exists(csv_path):
            print(f"❌ 找不到: {csv_path}")
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 新增两列
        df['波段终点_Up'] = None
        df['波段终点_Down'] = None
        
        # 1. 处理 D0 基准点（第一行，索引为0）
        if len(df) > 0:
            d0_close = df.loc[0, '收盘']
            # 查找紧随其后的第一个有效波段类型
            valid_waves = df[df['修正后波段ID'] != 0]
            if not valid_waves.empty:
                first_type = valid_waves.iloc[0]['波段类型']
                if first_type == 'up':
                    df.loc[0, '波段终点_Up'] = d0_close
                else:
                    df.loc[0, '波段终点_Down'] = d0_close
            else:
                # 如果没有后续波段，默认放 Up
                df.loc[0, '波段终点_Up'] = d0_close

        # 2. 获取所有唯一的波段ID，并过滤掉0
        wave_ids = [wid for wid in df['修正后波段ID'].unique() if pd.notna(wid) and wid != 0]
        
        for wid in wave_ids:
            # 获取该波段的所有行
            wave_rows = df[df['修正后波段ID'] == wid]
            if wave_rows.empty:
                continue
                
            # 提取该波段的最后一天索引和类型
            last_row_idx = wave_rows.index[-1]
            wave_type = wave_rows.loc[last_row_idx, '波段类型']
            close_price = wave_rows.loc[last_row_idx, '收盘']
            
            # 根据类型填入对应的列
            if wave_type == 'up':
                df.loc[last_row_idx, '波段终点_Up'] = close_price
            elif wave_type == 'down':
                df.loc[last_row_idx, '波段终点_Down'] = close_price
                
        # 保存
        out_path = os.path.join(base_dir, f"{code}_step4_peaks.csv")
        df.to_csv(out_path, index=False)
        print(f"✅ {code} 完成 | 保存至: {out_path}")

if __name__ == "__main__":
    main()
