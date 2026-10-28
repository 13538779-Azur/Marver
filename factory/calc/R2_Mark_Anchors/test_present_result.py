import pandas as pd
import os

# 读取刚才跑出来的原始结果 CSV
csv_path = "Data/analysis_results/ma60_abc_analysis.csv"
if not os.path.exists(csv_path):
    print("❌ 找不到结果文件，请先跑 test_full_analysis.py")
else:
    df = pd.read_csv(csv_path)
    
    # 丢弃空数据
    df = df.dropna(subset=['A_D0-60', 'B_D0-20', 'C_D0'])
    
    # 重新判定大类与小类
    df['大类'] = df.apply(lambda x: 'A < C (长周期向上)' if x['A_D0-60'] < x['C_D0'] else 'A > C (长周期向下)', axis=1)
    
    def get_subclass(row):
        A, B, C = row['A_D0-60'], row['B_D0-20'], row['C_D0']
        if A < C:
            if A < B < C: return '1. 单边上涨 (A < B < C)'
            elif A < C < B: return '2. 近期冲高回落 (A < C < B)'
            elif B < A < C: return '3. 近期挖坑反弹 (B < A < C)'
            else: return '其他(A<C)'
        else:
            if A > B > C: return '1. 单边下跌 (A > B > C)'
            elif C < A < B: return '2. 近期反弹后阴跌 (C < A < B)'
            elif B < C < A: return '3. 近期急跌后企稳 (B < C < A)'
            else: return '其他(A>C)'
            
    df['小类'] = df.apply(get_subclass, axis=1)
    
    # 统计打印
    total = len(df)
    print(f"=== MA60 形态分布统计 (共 {total} 只有效数据) ===\n")
    
    for big_class in ['A < C (长周期向上)', 'A > C (长周期向下)']:
        sub_df = df[df['大类'] == big_class]
        sub_total = len(sub_df)
        print(f"🔹 【{big_class}】 (共 {sub_total} 只，占比 {sub_total/total*100:.1f}%)")
        
        counts = sub_df['小类'].value_counts()
        for name, count in counts.items():
            print(f"    ├── {name}: {count} 只 ({count/sub_total*100:.1f}%)")
        print()
