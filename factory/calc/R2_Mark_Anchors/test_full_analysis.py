import pandas as pd
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))

from Infra.core import db_io
from Factory.calc.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.calc.R2_Mark_Anchors.step02_find_d1 import step02_find_d1
from Factory.calc.R2_Mark_Anchors.step02_sub_calc_return import step02_sub_calc_return

codes = [r[0] for r in db_io.query("SELECT DISTINCT 代码 FROM User_daily")]
print(f"共 {len(codes)} 只股票，开始全量计算...")

results = []

for i, code in enumerate(codes):
    df = db_io.query(f"SELECT 日期, 最高, 最低, 收盘, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
    if df.empty: continue
    df['日期'] = pd.to_datetime(df['日期'])
    
    context = {'df': df, 'features': {}}
    
    # 1. D0
    context['features'].update(step01_find_d0(context, {})['features'])
    if not context['features'].get('has_d0'): continue
        
    # 2. D1
    context['features'].update(step02_find_d1(context, {})['features'])
    if not context['features'].get('has_d1'): continue
    
    # 3. 收益
    context['features'].update(step02_sub_calc_return(context, {})['features'])
    if not context['features'].get('has_return'): continue
        
    d0_idx = context['features']['d0_idx']
    drop_days = context['features']['d1_drop_days']
    
    main_class = ""
    sub_class = ""
    
    # 只有 D0 之前有 60 天数据才能算 A/B/C
    if d0_idx >= 60:
        A = float(df.loc[d0_idx - 60, 'MA60'])
        B = float(df.loc[d0_idx - 20, 'MA60'])
        C = float(df.loc[d0_idx, 'MA60'])
        
        if pd.notna(A) and pd.notna(B) and pd.notna(C):
            if A < B < C:
                main_class = "uptrend_oversold"
            elif A > B > C:
                main_class = "V_reversal"
            elif A < C < B:
                sub_class = "A < C < B"
            elif B < A < C:
                sub_class = "B < A < C"
            elif C < A < B:
                sub_class = "C < A < B"
            elif B < C < A:
                sub_class = "B < C < A"
            else:
                sub_class = "EQUAL"
                
    results.append({
        '代码': code,
        '大类标签': main_class,
        '亚类标签': sub_class,
        '下行天数': drop_days,
        'A_D0-60': A if d0_idx >= 60 else None,
        'B_D0-20': B if d0_idx >= 60 else None,
        'C_D0': C if d0_idx >= 60 else None,
    })
    
    if (i + 1) % 500 == 0:
        print(f"已处理 {i + 1} / {len(codes)}")

out_df = pd.DataFrame(results)

print("\n=== 大类标签统计 ===")
print(out_df['大类标签'].value_counts(dropna=False))

print("\n=== 交叉 4 类的数量统计 ===")
print(out_df['亚类标签'].value_counts(dropna=False))

# 导出 CSV 供查看
out_path = "Data/analysis_results/ma60_abc_analysis.csv"
import os
os.makedirs(os.path.dirname(out_path), exist_ok=True)
out_df.to_csv(out_path, index=False, encoding='utf-8-sig')
print(f"\n✅ 结果已存入: {out_path}")
