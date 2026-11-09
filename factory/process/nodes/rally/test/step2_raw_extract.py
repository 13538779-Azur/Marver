# -*- coding: utf-8 -*-
"""
2. 客观波段切分
1. 读取 step1_baseline.csv
2. 按每日 daily_return 正负交替切分：up / down / flat(0%)
3. D0 作为起点，其涨跌幅不累加，仅作字段记录
4. 输出：追加波段属性列后的 CSV
"""
import sys, os
import pandas as pd

STOCKS = ['002900', '002141', '002212', '603823', '605179', '600721', '601086']

def main():
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../../../../data/output/test"))
    os.makedirs(base_dir, exist_ok=True)

    print("🚀 执行【第2步：客观波段切分】")
    
    for code in STOCKS:
        csv_path = os.path.join(base_dir, f"{code}_step1_baseline.csv")
        if not os.path.exists(csv_path):
            print(f"❌ 找不到: {csv_path}")
            continue
            
        df = pd.read_csv(csv_path)
        if len(df) < 2: continue
        
        # 获取 D0 当日涨幅
        d0_return = df.loc[0, 'daily_return']
        df['D0当日涨幅'] = d0_return
        
        segments = []
        current_type = None
        start_idx = 0
        current_sum = 0.0

        for i in range(len(df)):
            ret = df.loc[i, 'daily_return']
            
            # D0 忽略累加
            if i == 0:
                continue

            if ret > 0:
                direction = 'up'
            elif ret < 0:
                direction = 'down'
            else:
                direction = 'flat'

            if current_type is None:
                current_type = direction
                start_idx = 0 # 段包含 D0
                current_sum = ret
            elif direction != current_type:
                segments.append({
                    'start_idx': start_idx,
                    'end_idx': i - 1,
                    'type': current_type,
                    'gain': round(current_sum, 2)
                })
                start_idx = i
                current_type = direction
                current_sum = ret
            else:
                current_sum += ret

        # 收尾最后一段
        if current_type is not None:
            segments.append({
                'start_idx': start_idx,
                'end_idx': len(df) - 1,
                'type': current_type,
                'gain': round(current_sum, 2)
            })

        # 追加波段属性到原表
        df['波段类型'] = None
        df['波段开始日'] = None
        df['波段结束日'] = None
        df['波段累加涨幅'] = None

        for seg in segments:
            s_idx, e_idx = seg['start_idx'], seg['end_idx']
            df.loc[s_idx:e_idx, '波段类型'] = seg['type']
            df.loc[s_idx:e_idx, '波段开始日'] = df.loc[s_idx, '日期']
            df.loc[s_idx:e_idx, '波段结束日'] = df.loc[e_idx, '日期']
            df.loc[s_idx:e_idx, '波段累加涨幅'] = seg['gain']

        # 导出
        out_path = os.path.join(base_dir, f"{code}_step2_bands.csv")
        df.to_csv(out_path, index=False)
        print(f"✅ {code} 完成 | 切出 {len(segments)} 段 | 保存至: {out_path}")

if __name__ == "__main__":
    main()
