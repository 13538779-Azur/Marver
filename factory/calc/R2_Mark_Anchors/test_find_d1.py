import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))
import pandas as pd
from Infra.core import db_io
from Factory.calc.R2_Mark_Anchors.step01_find_d0 import step01_find_d0

def find_d1_logic(df, d0_idx):
    if d0_idx < 60:
        return None, "D0之前数据不足60天", "unknown"
        
    A_val = float(df.loc[d0_idx - 60, 'MA60'])
    C_val = float(df.loc[d0_idx, 'MA60'])
    
    # 提取 A 和 C 之间的区间数据（不包含两端）
    interval = df.iloc[d0_idx - 59 : d0_idx]
    
    d1_idx = None
    reason = ""
    
    if A_val > C_val:
        main_class = "V_reversal"
        # 下降通道：找区间最高点
        max_b_val = float(interval['MA60'].max())
        idx_max_b = interval['MA60'].idxmax()
        
        if max_b_val > A_val:
            # 突破了A，这是真反抗，高点即D1
            d1_idx = idx_max_b
            reason = "A>C, 区间最高点突破A (真反抗高点)"
        else:
            # 没突破A，纯单边阴跌，继续回溯
            reason = "A>C, 单边阴跌无反抗 (继续回溯)"
            curr_idx = d0_idx - 60
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'MA60'])
                prev_val = float(df.loc[curr_idx - 1, 'MA60'])
                if prev_val <= curr_val: # 寻找企稳点
                    d1_idx = curr_idx
                    break
                curr_idx -= 1
    else:
        main_class = "Up_trend"
        # 上升通道：找区间最低点
        min_b_val = float(interval['MA60'].min())
        idx_min_b = interval['MA60'].idxmin()
        
        if min_b_val < A_val:
            # 跌破了A，这是真砸坑，低点即D1
            d1_idx = idx_min_b
            reason = "A<C, 区间最低点跌破A (真砸坑低点)"
        else:
            # 没跌破A，纯单边狂涨，继续回溯
            reason = "A<C, 单边狂涨未跌破A (继续回溯)"
            curr_idx = d0_idx - 60
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'MA60'])
                prev_val = float(df.loc[curr_idx - 1, 'MA60'])
                if prev_val >= curr_val: # 寻找拐头点
                    d1_idx = curr_idx
                    break
                curr_idx -= 1

    return d1_idx, reason, main_class

stocks = ['603823', '605179', '601086', '600127', '600721', '600371', '002084', '002900', '002212']

for code in stocks:
    df = db_io.query(f"SELECT 日期, 最低, 收盘, MA60 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
    if df.empty: continue
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.reset_index(drop=True)
    
    context = {'df': df, 'features': {}}
    res_d0 = step01_find_d0(context, {})
    if not res_d0['features'].get('has_d0'): continue
        
    d0_idx = res_d0['features']['d0_idx']
    d0_date = df.loc[d0_idx, '日期'].date()
    
    d1_idx, reason, main_class = find_d1_logic(df, d0_idx)
    
    if d1_idx is not None:
        d1_date = df.loc[d1_idx, '日期'].date()
        drop_days = d0_idx - d1_idx
        print(f"=== {code} ===")
        print(f"  D0: {d0_date} | D1: {d1_date} | 间隔: {drop_days}天")
        print(f"  大类: {main_class} | 逻辑: {reason}\n")
    else:
        print(f"=== {code} === 未找到 D1, 原因: {reason}\n")
