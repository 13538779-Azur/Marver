import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
import pandas as pd
from Infra.core import db_io
from Factory.calc.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.calc.R2_Mark_Anchors.step02_find_d1 import step02_find_d1

codes = [r[0] for r in db_io.query("SELECT DISTINCT 代码 FROM User_daily")]
print(f"共 {len(codes)} 只股票，开始统计大类...")

results = []

for i, code in enumerate(codes):
    df = db_io.query(f"SELECT 日期, 最低, 收盘, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
    if df.empty: continue
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.reset_index(drop=True)
    
    context = {'df': df, 'features': {}}
    
    # 1. D0
    context['features'].update(step01_find_d0(context, {})['features'])
    if not context['features'].get('has_d0'): 
        results.append({'代码': code, '大类标签': 'd0_fail'})
        continue
        
    # 2. D1 及分类
    context['features'].update(step02_find_d1(context, {})['features'])
    
    main_class = context['features'].get('main_class', 'unknown')
    d0_date = context['features'].get('d0_date', '')
    d1_date = context['features'].get('d1_date', '')
    drop_days = context['features'].get('d1_drop_days', None)
    
    results.append({
        '代码': code,
        '大类标签': main_class,
        'D0日期': d0_date,
        'D1日期': d1_date,
        '下行天数': drop_days
    })
    
    if (i + 1) % 500 == 0:
        print(f"已处理 {i + 1} / {len(codes)}")

out_df = pd.DataFrame(results)
out_path = "Data/analysis_results/main_class_stats.csv"
os.makedirs(os.path.dirname(out_path), exist_ok=True)
out_df.to_csv(out_path, index=False, encoding='utf-8-sig')

print("\n=== 大类标签统计 ===")
print(out_df['大类标签'].value_counts(dropna=False))

print(f"\n✅ 结果已输出至: {out_path}")
