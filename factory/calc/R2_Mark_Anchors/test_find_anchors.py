import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))))

from Infra.core import db_io
import pandas as pd

def test_slide_window(code, d0x_init_start='2026-01-01', step=60):
    print(f"\n=== 测试滑动窗口: {code} ===")
    
    df = db_io.query(f"SELECT 日期, 最低, 收盘 FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC", as_df=True)
    if df.empty:
        print("无数据")
        return
        
    df['日期'] = pd.to_datetime(df['日期'])
    start_date = pd.to_datetime(d0x_init_start)
    df_scope = df[df['日期'] >= start_date].reset_index(drop=True)
    
    current_end = len(df_scope) - 1
    
    while current_end >= step:
        start_A = current_end - step + 1
        window_A = df_scope.iloc[start_A : current_end + 1]
        min_A = float(window_A['最低'].min())
        
        end_B = start_A - 1
        start_B = max(0, end_B - step + 1)
        window_B = df_scope.iloc[start_B : end_B + 1]
        
        if window_B.empty:
            break
            
        min_B = float(window_B['最低'].min())
        
        print(f"窗口A: {window_A['日期'].min().date()} ~ {window_A['日期'].max().date()} | 低: {min_A}")
        print(f"窗口B: {window_B['日期'].min().date()} ~ {window_B['日期'].max().date()} | 低: {min_B}")
        
        if min_B > min_A:
            print("判定: B > A (远端更高)，继续滑动...\n")
            current_end = end_B
        else:
            print("判定: B <= A (远端更低)，停止滑动！\n")
            combined = df_scope.iloc[start_B : current_end + 1]
            d0x_idx = combined['最低'].idxmin()
            print(f"✅ 锁定: {df_scope.loc[d0x_idx, '日期'].date()} | 最低: {df_scope.loc[d0x_idx, '最低']} | 收盘: {df_scope.loc[d0x_idx, '收盘']}")
            return
            
    # 兜底
    print("⚠️ 触达边界，触发兜底")
    d0x_idx = df_scope['最低'].idxmin()
    print(f"✅ 兜底锁定: {df_scope.loc[d0x_idx, '日期'].date()} | 最低: {df_scope.loc[d0x_idx, '最低']}")

if __name__ == "__main__":
    stocks = ['600721', '605179', '002084', '603823', '002900']
    for code in stocks:
        test_slide_window(code)
