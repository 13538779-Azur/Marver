# -*- coding: utf-8 -*-
"""
第5步：两轮峰值确认（寻找局部最高点）
1. 读取 step4 的数据。
2. 提取所有 up 波段的终点（排除 D0）。
3. 遍历相邻的两个 up 终点：
   - 若后 > 前：前标为【阶段高点】，后保留为当前候选。
   - 若后 < 前：前确认为【峰值】，后作为新的候选。
4. 遍历结束，最后一个候选点必然标为【峰值】。
5. 追加【峰状态】列，输出为 step5 CSV。
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    
    print("🚀 执行【第5步：两轮峰值确认】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step4_peaks.csv")
        if not os.path.exists(csv_path):
            print(f"❌ 找不到: {csv_path}")
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 初始化新列
        df['峰状态'] = None
        
        # 提取所有 up 波段的终点索引
        up_end_indices = df[df['波段终点_Up'].notna()].index.tolist()
        
        # 排除第一行（D0）
        up_end_indices = [idx for idx in up_end_indices if idx > 0]
        
        if not up_end_indices:
            print(f"⚠️ {code} 没有 up 波段")
            out_path = os.path.join(base_dir, f"{code}_step5_confirmed.csv")
            df.to_csv(out_path, index=False)
            continue

        # 遍历比较
        for i in range(len(up_end_indices) - 1):
            curr_idx = up_end_indices[i]
            next_idx = up_end_indices[i+1]
            
            curr_close = df.loc[curr_idx, '波段终点_Up']
            next_close = df.loc[next_idx, '波段终点_Up']
            
            if next_close > curr_close:
                # 后一个高于前一个，当前只是阶段高点
                df.loc[curr_idx, '峰状态'] = '阶段高点'
            else:
                # 后一个低于前一个，当前确认为峰值
                df.loc[curr_idx, '峰状态'] = '峰值'
                
        # 最后一个必然是峰值
        last_idx = up_end_indices[-1]
        df.loc[last_idx, '峰状态'] = '峰值'

        # 保存
        out_path = os.path.join(base_dir, f"{code}_step5_confirmed.csv")
        df.to_csv(out_path, index=False)
        
        # 打印检查
        print(f"\n✅ {code} 完成 | 共标记 {len(up_end_indices)} 个 up 终点")
        for idx in up_end_indices:
            date = df.loc[idx, '日期']
            close = df.loc[idx, '波段终点_Up']
            status = df.loc[idx, '峰状态']
            print(f"   {date} | 收盘: {close:.2f} | {status}")

if __name__ == "__main__":
    main()
