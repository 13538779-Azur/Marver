# -*- coding: utf-8 -*-
"""build_dataset.py —— 针对样板股提取 T01~T04 特征与弱标签"""
import sys
import os
import pandas as pd
import numpy as np

sys.path.insert(0, os.path.abspath('.'))
from core import db_io

def process_stock(code):
    print(f"--- 处理股票: {code} ---")
    # 1. 获取全量日线（按时间正序）
    sql = f"SELECT * FROM User_daily WHERE code = '{code}' ORDER BY 日期 ASC"
    df = db_io.query(sql, as_df=True)
    
    if df.empty:
        print(f"⚠️ 找不到股票 {code} 的数据。")
        return None

    # 转换为 float 方便计算
    numeric_cols = ['开盘', '最高', '最低', '收盘', '日成交量', '日成交额', 'CP', 'TP', '换手率TR', 'TA3', 'TA5', '盘后异动', 'MA20', 'MA60']
    for c in numeric_cols:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors='coerce')

    df = df.reset_index(drop=True)
    
    # 初始化需要的列
    df['Stage'] = 'None' # 状态机：None, Watching(信号1后), Pullback(回踩期)
    df['D0x_Idx'] = np.nan
    df['Signal1_Date'] = pd.NaT
    df['Signal2_Date'] = pd.NaT
    
    # ================= 弱标签初始化 =================
    df['label_signal1'] = 0
    df['label_pullback_safe'] = 0
    df['label_buy'] = 0  # 1=成功, -1=失败

    # ================= 预定义参数（暂用硬编码，后续从库读） =================
    N_BACK = 20          # 跌破前 N 天新低
    A_CHG = 5.0          # 信号1：单日涨幅 > 5%
    RATIO_LO = 1.2       # 信号1：TR/TA5 下限
    RATIO_HI = 5.0       # 信号1：TR/TA5 上限
    PULLBACK_TOL = 0.02  # 回踩 CP 容错率 2%
    MAX_PULLBACK_DAYS = 10 # 回踩最长天数

    # ================= T02：遍历寻找 D0x =================
    # 注意：MVP阶段暂不找 D1，仅用 D0x 作为锚点
    d0x_list = []
    for i in range(N_BACK, len(df)):
        current_low = df.loc[i, '最低']
        prev_lows = df.loc[i-N_BACK:i-1, '最低']
        if current_low < prev_lows.min():
            d0x_list.append(i)
            df.loc[i, 'D0x_Idx'] = i

    print(f"共找到 {len(d0x_list)} 个底部 D0x。")

    # ================= T04：状态机追踪信号与买点 =================
    active_watch = None # 记录当前追踪的 D0x 索引

    for i in range(len(df)):
        row = df.loc[i]
        
        # 如果这一天是 D0x，开启一个新的观察期
        if i in d0x_list:
            active_watch = i
            continue

        # --- 状态机逻辑 ---
        if active_watch is not None:
            # 状态 A：寻找 信号日1 (异动)
            if df.loc[i, 'Stage'] == 'None':
                prev_close = df.loc[i-1, '收盘'] if i > 0 else None
                close = df.loc[i, '收盘']
                tr = df.loc[i, '换手率TR']
                ta5 = df.loc[i, 'TA5']
                
                if prev_close and close and tr and ta5:
                    chg = (close / prev_close - 1) * 100
                    ratio = tr / ta5 if ta5 > 0 else 0
                    
                    if chg > A_CHG and RATIO_LO < ratio < RATIO_HI:
                        df.loc[i, 'Stage'] = 'Watching'
                        df.loc[i, 'label_signal1'] = 1
                        df.loc[i, 'Signal1_Date'] = row['日期']
                        pullback_low = close # 记录回踩期最低价
            
            # 状态 B：信号日1之后的回踩期
            elif df.loc[i, 'Stage'] == 'Watching':
                # 更新回踩期最低价
                pullback_low = min(pullback_low, row['最低'])
                
                # 检查回踩是否安全（不破 CP - 容错）
                cp = row['CP']
                if cp and pullback_low < (cp * (1 - PULLBACK_TOL)):
                    # 破位，判定失败
                    df.loc[i, 'Stage'] = 'Failed'
                    df.loc[i, 'label_pullback_safe'] = -1
                    active_watch = None # 结束这次追踪
                    continue
                else:
                    df.loc[i, 'label_pullback_safe'] = 1
                
                # 检查是否触发 信号日2 (买点：回踩企稳后的放量阳线)
                prev_close = df.loc[i-1, '收盘']
                close = df.loc[i, '收盘']
                tr = df.loc[i, '换手率TR']
                
                if prev_close and close:
                    if close > prev_close and close > row['开盘'] and tr > df.loc[i-1, '换手率TR']:
                        # 触发买点
                        df.loc[i, 'Stage'] = 'Buy'
                        df.loc[i, 'Signal2_Date'] = row['日期']
                        
                        # 验证买点是否成功（未来 5 天收益 > 10%）
                        future_idx = min(i + 5, len(df) - 1)
                        future_high = df.loc[i:future_idx, '最高'].max()
                        if (future_high / close - 1) >= 0.10:
                            df.loc[i, 'label_buy'] = 1
                        else:
                            df.loc[i, 'label_buy'] = -1
                            
                        active_watch = None # 本次追踪完成

    return df

if __name__ == "__main__":
    code = "605179" # 用你指定的样板股测试
    df_result = process_stock(code)
    
    if df_result is not None:
        # 筛选出发生事件的日子，供人工核对
        events = df_result[(df_result['label_signal1'] == 1) | (df_result['Stage'].isin(['Watching', 'Buy', 'Failed']))]
        
        print("\n--- 事件触发记录 ---")
        if events.empty:
            print("未触发任何信号，可能是阈值过严或数据区间不对。")
        else:
            cols_to_show = ['日期', '收盘', 'CP', '换手率TR', 'Stage', 'label_signal1', 'label_pullback_safe', 'label_buy']
            print(events[cols_to_show].to_string())
            
        # 保存为 parquet 供 Qlib 使用
        output_path = f"data/dataset_{code}.parquet"
        df_result.to_parquet(output_path)
        print(f"\n✅ 数据集已保存至 {output_path}")
