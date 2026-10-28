import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))

from Infra.core import db_io
from Factory.calc.R2_Mark_Anchors.step01_find_d0 import step01_find_d0
import pandas as pd

def run_full_market():
    print("🚀 开始全市场 D0 形态分类 + 收益统计...")
    
    stocks = [r[0] for r in db_io.query("SELECT DISTINCT 代码 FROM User_base")]
    print(f"✅ 获取到 {len(stocks)} 只股票，开始遍历...")
    
    results = []
    
    for i, code in enumerate(stocks):
        if i % 200 == 0:
            print(f"  进度: {i}/{len(stocks)} ...")
            
        df = db_io.query(f"SELECT 日期, 最低, 最高, 收盘, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
        if df.empty:
            continue
            
        df['日期'] = pd.to_datetime(df['日期'])
        
        # Step 1: 找 D0
        context = {'df': df, 'features': {}}
        res_d0 = step01_find_d0(context, {})
        if not res_d0['features'].get('has_d0'):
            continue
            
        d0_idx = res_d0['features']['d0_idx']
        d0_date = res_d0['features']['d0_date']
        d0_close = float(res_d0['features']['d0_close'])
        
        # Step 2: 找 D1 算下行天数
        d1_idx = None
        for j in range(d0_idx, 0, -1):
            if pd.notna(df.loc[j, 'MA60']) and pd.notna(df.loc[j-1, 'MA60']):
                if df.loc[j, 'MA60'] >= df.loc[j-1, 'MA60']:
                    d1_idx = j
                    break
                    
        if d1_idx is None:
            continue
            
        drop_days = int(d0_idx - d1_idx)
        
        # Step 3: 核心分类逻辑
        main_class = "unknown" 
        
        if drop_days <= 30:
            # 只有小于30天，才做 V_reversal / uptrend_oversold 的区分
            d0_ma60 = df.loc[d0_idx, 'MA60']
            past_ma60 = None
            
            # 找 60 天前
            past_idx = d0_idx - 60
            if past_idx < 0:
                # 若不够 60 天，找当年第一个交易日
                d0_year = df.loc[d0_idx, '日期'].year
                year_df = df[df['日期'].dt.year == d0_year]
                if not year_df.empty:
                    past_idx = year_df.index[0]
            
            if past_idx >= 0:
                past_ma60 = df.loc[past_idx, 'MA60']
                
            if pd.notna(d0_ma60) and pd.notna(past_ma60):
                if d0_ma60 > past_ma60:
                    main_class = "uptrend_oversold"
                else:
                    main_class = "unknown" # 不满足 uptrend 条件的
            else:
                main_class = "unknown"
        else:
            # 大于30天，保留 V_reversal 逻辑？用户说没 L_rise了，那就默认 unknown 或 V_reversal？
            # 既然用户说 L_rise 没了，那这里直接 unknown
            main_class = "unknown"
                
        # Step 4: 收益计算
        df_after = df.loc[d0_idx:]
        if not df_after.empty:
            t_idx = df_after['收盘'].idxmax()
            t_close = float(df.loc[t_idx, '收盘'])
            cum_gain = round((t_close / d0_close - 1) * 100, 2)
            rise_days = int(t_idx - d0_idx)
            avg_daily_gain = round(cum_gain / rise_days, 2) if rise_days > 0 else 0.0
        else:
            t_close, cum_gain, rise_days, avg_daily_gain = None, None, None, None
                
        results.append({
            "code": code,
            "d0_date": d0_date,
            "d0_close": d0_close,
            "drop_days": drop_days,
            "main_class": main_class,
            "cum_gain": cum_gain,
            "rise_days": rise_days,
            "avg_daily_gain": avg_daily_gain
        })
        
    out_df = pd.DataFrame(results)
    out_df.to_csv("Data/output/d0_full_market_test.csv", index=False, encoding='utf-8-sig')
    
    print("\n=== 🎉 全量计算完成，结果已保存至 Data/output/d0_full_market_test.csv ===")
    print("📊 各类别数量统计：")
    print(out_df['main_class'].value_counts().to_string())
    print("======================================================")

if __name__ == "__main__":
    run_full_market()
