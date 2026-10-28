import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
import pandas as pd
from Infra.core import db_io
from Factory.calc.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
from Factory.calc.R2_Mark_Anchors.step02_find_d1 import step02_find_d1
from Factory.calc.R2_Mark_Anchors.step03_find_d2 import step03_find_d2

# 挑选 5 只股票，其中包含之前确认的 V_reversal 和可能不是的
stocks = ['600721', '605179', '601086', '600127', '002084', '603823']

for code in stocks:
    df = db_io.query(f"SELECT 日期, 最高, 最低, 收盘, MA60, 换手率TR FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
    if df.empty: continue
    df['日期'] = pd.to_datetime(df['日期'])
    df['换手率TR'] = pd.to_numeric(df['换手率TR'], errors='coerce').astype(float)
    df = df.reset_index(drop=True)
    
    context = {'df': df, 'features': {}}
    
    # 1. 找 D0
    context['features'].update(step01_find_d0(context, {})['features'])
    if not context['features'].get('has_d0'): continue
        
    # 2. 找 D1 (大类)
    context['features'].update(step02_find_d1(context, {})['features'])
    
    # 3. 找 D2
    try:
        res_d2 = step03_find_d2(context, {})
        context['features'].update(res_d2['features'])
    except ValueError as e:
        print(f"=== {code} === 异常: {e}\n")
        continue

    d0_date = context['features'].get('d0_date')
    d1_date = context.get('features', {}).get('d1_date', '无')
    main_class = context['features'].get('main_class', '无')
    d2_date = context['features'].get('d2_date', '无')
    d2_role = context['features'].get('d2_role', '无')
    drop_days = context['features'].get('d1_d0_days', '无')
    
    print(f"=== {code} ===")
    print(f"  大类: {main_class} | 下行天数: {drop_days}天")
    print(f"  D1: {d1_date} | D0: {d0_date} | D2: {d2_date} | 角色: {d2_role}")
    
    # 校验：如果找出了 D2，打印 D1~D0 区间换手率最低的3天，验证 D2 是否真的是最低点
    d1_idx = context['features'].get('d1_idx')
    d0_idx = context['features'].get('d0_idx')
    d2_idx = context['features'].get('d2_idx')
    
    if d2_idx is not None and d1_idx is not None and d0_idx is not None:
        df_seg = df.loc[d1_idx : d0_idx].copy()
        lowest_3 = df_seg.nsmallest(3, '换手率TR')[['日期', '换手率TR']]
        print(f"  [验证] D1~D0区间内换手率最低的3天:")
        for _, row in lowest_3.iterrows():
            is_d2 = (row['日期'].date() == pd.to_datetime(d2_date).date())
            mark = " <-- 命中 D2" if is_d2 else ""
            print(f"    {row['日期'].date()}: {row['换手率TR']}{mark}")
    print()
