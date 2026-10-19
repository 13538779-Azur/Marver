# -*- coding: utf-8 -*-
import pandas as pd
import numpy as np
from sklearn.tree import DecisionTreeClassifier, export_text
import os
import sys

# 动态定位 Marver 根目录
_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

# 引入基础设施层的 db_io
from infrastructure.core import db_io

# ==========================================
# 核心：默认规则配置 (对应 UI 上的配置面板)
# ==========================================
DEFAULT_RULES = {
    "n_back_low": 60,      
    "min_d1_gap": 30,      
    "pd2_length": 20,      
    "a_chg": 4.5,          
    "a_ratio_lo": 0.8,     
    "a_ratio_hi": 2.0,     
    "b_chg_3d": 7.5,       
    "b_ratio_lo": 1.0,     
    "b_ratio_hi": 1.5,     
    "x_days": 5,           
    "limit_up_th": 9.8,    
    "rally_3d": 25.0,      
    "rally_5d": 35.0,      
    "rally_7d": 49.0,      
    "target_return": 10.0, 
    "hold_days": 10        
}

def run_single_stock_logic(code="605179", start_date="2026-06-29", end_date="2026-10-19", rules=None):
    if rules is None:
        rules = DEFAULT_RULES

    # 从顶层准则读取涨停阈值
    eval_p = db_io.load_params("Global_Eval") or {}
    limit_up_th = float(eval_p.get("day_S", rules["limit_up_th"]))
    
    print(f"=== 步骤 1：验证 {code} 的初设规则 ===")
    
    sql = f"SELECT * FROM User_daily WHERE code = '{code}' ORDER BY 日期 ASC"
    df = db_io.query(sql, as_df=True)
    if df.empty:
        print(f"⚠️ 未找到 {code} 的数据")
        return False
        
    numeric_cols = ['开盘', '最高', '最低', '收盘', '日成交量', '日成交额', 'CP', 'TP', 
                    '换手率TR', 'TA3', 'TA5', 'MA20', 'MA40', 'MA45', 'MA60']
    for c in numeric_cols:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors='coerce')
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.reset_index(drop=True)
    
    df['x_ratio'] = (df['换手率TR'] / df['TA5']).round(2)
    df['y_change'] = (df['收盘'].pct_change() * 100).round(2)
    df['TA20'] = df['换手率TR'].rolling(rules["pd2_length"]).mean()

    # 1. 寻 D0x
    start_dt = pd.to_datetime(start_date)
    end_dt = pd.to_datetime(end_date)
    df_scope = df[(df['日期'] >= start_dt) & (df['日期'] <= end_dt)]
    if df_scope.empty:
        print("  ❌ 区间内无数据，验证失败。")
        return False
        
    d0x_idx = df_scope['最低'].idxmin()
    d0x_low = df.loc[d0x_idx, '最低']
    
    back_start = max(0, d0x_idx - rules["n_back_low"])
    if not (d0x_low < df.loc[back_start:d0x_idx-1, '最低'].min()):
        print(f"  ❌ 未创前 {rules['n_back_low']} 天新低，验证失败。")
        return False

    # 2. 找 D1
    d1_idx = None
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                d1_idx = i
                break
    if d1_idx is None or (d0x_idx - d1_idx) < rules["min_d1_gap"]:
        print(f"  ❌ D1 寻找失败或间隔不足 {rules['min_d1_gap']} 天。")
        return False

    # 3. 找 D2
    seg = df.loc[d1_idx:d0x_idx, 'TA20'].dropna()
    if seg.empty:
        print("  ❌ TA20 数据不足，无法切分阶段。")
        return False
    d2_idx = seg.idxmin()
    pd2_start = max(d1_idx, d2_idx - rules["pd2_length"] + 1)

    # 4. 找 D3
    d3_idx = None
    for i in range(d0x_idx + 1, len(df)):
        chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
        ratio = df.loc[i, '换手率TR'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
        
        if chg > rules["a_chg"] and rules["a_ratio_lo"] < ratio < rules["a_ratio_hi"]:
            d3_idx = i
            break
        if i - 3 >= 0:
            chg_3d = (df.loc[i, '收盘'] / df.loc[i-3, '收盘'] - 1) * 100
            ratio_b = df.loc[i, 'TA3'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
            if chg_3d > rules["b_chg_3d"] and rules["b_ratio_lo"] < ratio_b < rules["b_ratio_hi"]:
                d3_idx = i
                break
                
    if d3_idx is None:
        print("  ❌ 未找到 D3 信号，验证失败。")
        return False

    # 防伪
    if df.loc[d0x_idx:d0x_idx+rules["x_days"], '最低'].min() < d0x_low:
        print(f"  ❌ 防伪失败（{rules['x_days']}天内跌破 D0x）。")
        return False

    # 5. 找 T (首板 + 连涨验证)
    t_idx = None
    for i in range(d3_idx + 1, len(df)):
        close = df.loc[i, '收盘']
        high = df.loc[i, '最高']
        prev_close = df.loc[i-1, '收盘']
        
        chg_pct = (close / prev_close - 1) * 100
        is_limit_up = (close == high) and (chg_pct >= limit_up_th)
        
        if is_limit_up:
            valid_rally = False
            if i + 2 < len(df):
                if (df.loc[i+2, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100 > rules["rally_3d"]:
                    valid_rally = True
            if i + 4 < len(df):
                if (df.loc[i+4, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100 > rules["rally_5d"]:
                    valid_rally = True
            if i + 6 < len(df):
                if (df.loc[i+6, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100 > rules["rally_7d"]:
                    valid_rally = True
            
            if valid_rally:
                t_idx = i
                break

    if t_idx is None:
        print("  ❌ 未找到满足主升浪定义（首板+连涨）的 T 日。")
        return False

    # 6. 收益验证
    print("  🔍 正在执行第 6 步：收益验证...")
    buy_idx = t_idx - 1
    future_end = min(t_idx + rules["hold_days"], len(df) - 1)
    future_high = df.loc[buy_idx:future_end, '最高'].max()
    buy_close = df.loc[buy_idx, '收盘']
    profit = (future_high / buy_close - 1) * 100
    
    if profit < rules["target_return"]:
        print(f"  ❌ 收益不足：仅 {profit:.2f}% (需 > {rules['target_return']}%)，验证失败。")
        return False
        
    print(f"  ✅ 收益验证通过：T-1 买入后，未来最大涨幅 {profit:.2f}%。")
    print("--- 🎉 第一步验证：全部通过！ ---")

    # 7. 固化
    print("  🔍 正在执行第 7 步：生成标签...")
    df['Stage'] = 'None'
    df.loc[d1_idx:d2_idx-1, 'Stage'] = 'PD1'
    df.loc[d2_idx:d0x_idx, 'Stage'] = 'PD2'
    df.loc[d3_idx:buy_idx, 'Stage'] = 'Pullback'
    df.loc[t_idx:, 'Stage'] = 'Rally'

    df['label_buy'] = 0
    df.loc[buy_idx, 'label_buy'] = 1

    print("  🔍 正在执行第 8 步：计算市值特征...")
    try:
        share_info = db_io.query(f"SELECT share FROM User_base WHERE code = '{code}' LIMIT 1")
        if share_info and share_info[0][0] is not None:
            share = float(share_info[0][0])
        else:
            print(f"    ⚠️ User_base 中没有 {code} 的 share 数据，使用默认值 10.0")
            share = 10.0
        df['mkt_cap'] = share * df['收盘']
    except Exception as e:
        print(f"    ❌ 市值计算出错: {e}")
        return False

    print("  🔍 正在执行第 9 步：过滤数据并提取特征...")
    features = ['x_ratio', 'y_change', 'mkt_cap']
    df_ml = df.loc[d1_idx:, ['日期', 'Stage', 'label_buy'] + features].dropna()
    
    if df_ml.empty or len(df_ml) < 5:
        print(f"    ❌ 过滤后有效数据太少 ({len(df_ml)} 行)，无法训练决策树。")
        return False

    print("  🔍 正在执行第 10 步：训练决策树并提取规则...")
    X = df_ml[features]
    y = df_ml['label_buy']
    
    try:
        clf = DecisionTreeClassifier(max_depth=3, class_weight='balanced', random_state=42)
        clf.fit(X, y)
        rules_text = export_text(clf, feature_names=features, decimals=3)
    except Exception as e:
        print(f"    ❌ 训练决策树失败: {e}")
        return False

    print(f"\n=== 🎯 {code} 主升浪前夜（T-1）特征规则提取 ===")
    print(rules_text)
    
    out_path = os.path.join(ROOT_DIR, "data", f"{code}_sample.parquet")
    df_ml.to_parquet(out_path)
    print(f"✅ 数据已固化为 {out_path}")
    
    # 返回业务结果给 API 层（移除含 Timestamp 的 sample_data 防止 JSON 报错）
    return {
        "success": True, 
        "rules": rules_text
    }
