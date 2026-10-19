# -*- coding: utf-8 -*-
import sys
import os
import qlib
from qlib.data import D
from qlib.config import REG_CN
from sklearn.tree import DecisionTreeClassifier, export_text
import pandas as pd
import numpy as np

_current_dir = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, _current_dir)
sys.path.insert(0, os.path.abspath(os.path.join(_current_dir, '../../')))
ROOT_DIR = os.path.abspath(os.path.join(_current_dir, '../../../'))
sys.path.insert(0, ROOT_DIR)

from Manifest import QLIB_FIELDS, MARVER_FIELDS, FEATURE_COLS
from Label import add_labels
from infrastructure.core import db_io

def run_sample(sample_p: dict):
    # 1. 动态获取全市场股票池
    print("📋 正在从 MySQL 读取全市场股票池...")
    codes_df = db_io.query("SELECT DISTINCT code FROM User_daily", as_df=True)
    if codes_df.empty:
        raise ValueError("❌ MySQL 中 User_daily 表为空，无法获取股票池")
    
    codes = codes_df['code'].astype(str).tolist()
    print(f"✅ 成功加载 {len(codes)} 只股票准备训练")

    # 2. 初始化 Qlib
    qlib_bin_path = os.path.join(ROOT_DIR, "data", "qlib_bin")
    qlib.init(provider_uri=qlib_bin_path, region=REG_CN)
    
    # 3. 读取 Qlib 日线
    df = D.features(codes, QLIB_FIELDS, start_time="2024-11-01", end_time="2026-10-17").reset_index()
    
    if df.empty:
        return "Qlib 未读取到数据，请检查日期范围或标的代码", pd.DataFrame()
        
    df = df.rename(columns={'instrument': 'code'})
    df['code'] = df['code'].astype(str)

    # 4. 读取数据库静态标签
    codes_str = "','".join(codes)
    sql = f"SELECT code, {','.join(MARVER_FIELDS)} FROM User_base WHERE code IN ('{codes_str}')"
    db_df = db_io.query(sql, as_df=True)
    
    if not db_df.empty:
        db_df['code'] = db_df['code'].astype(str)
        for col in MARVER_FIELDS:
            if col in db_df.columns:
                db_df[col] = db_df[col].fillna('UNKNOWN').astype('category').cat.codes
        df = df.merge(db_df, on='code', how='left')
    else:
        for col in MARVER_FIELDS:
            df[col] = -1

    for col in MARVER_FIELDS:
        df[col] = df[col].fillna(-1)

    # 5. 构造动态技术特征
    df['return'] = df.groupby('code')['$close'].pct_change()
    df['turnover_ma5'] = df.groupby('code')['$turnover'].transform(lambda x: x.rolling(5).mean())
    df['vol_ma5'] = df.groupby('code')['$volume'].transform(lambda x: x.rolling(5).mean())
    
    # 6. 获取全局评价准则并打标签
    from params_control.params_com import PARAMS_COM
    eval_p = db_io.load_params("Global_Eval") or {}
    
    # 自动合并默认值：库里有就用库，没有就用 PARAMS_COM 的默认值
    for k, v in PARAMS_COM.items():
        if k not in eval_p or eval_p[k] is None or eval_p[k] == "None":
            eval_p[k] = v["value"]
            
    print(f"[Debug] 最终生效参数: window={eval_p['micro_window']}, up={eval_p['micro_up_th']}, dn={eval_p['micro_dn_th']}")
        
    df = add_labels(df, eval_p, label_type=sample_p['label_type'])
    
    # 清理缺失值（前5天没均线等）
    df = df.dropna(subset=FEATURE_COLS)

    # 7. 严格按时间切分，防止未来函数
    df = df.sort_values(by=['datetime', 'code']).reset_index(drop=True)
    split_idx = int(len(df) * sample_p['train_ratio'])
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]
    
    if len(train_df) == 0 or len(test_df) == 0:
        return "数据量不足，无法训练", pd.DataFrame()

    X_train = train_df[FEATURE_COLS + MARVER_FIELDS]
    y_train = train_df['target_label']
    X_test = test_df[FEATURE_COLS + MARVER_FIELDS]

    # 8. 训练决策树
    print("🌲 开始训练决策树...")
    tree = DecisionTreeClassifier(
        max_depth=sample_p['max_depth'], 
        min_samples_leaf=sample_p['min_samples_leaf'], 
        class_weight='balanced',
        random_state=42
    )
    tree.fit(X_train, y_train)

    rules_text = export_text(tree, feature_names=list(X_train.columns), decimals=3)

    # 9. 预测概率（为了UI渲染速度，这里取最新测试集的前 200 条展示）
    probs = tree.predict_proba(X_test)
    classes = tree.classes_
    
    prob_records = []
    for i in range(min(200, len(test_df))):
        date = test_df.iloc[i]['datetime'].date()
        code = test_df.iloc[i]['code']
        true_label = test_df.iloc[i]['target_label']
        prob_dict = {cls: probs[i][j] for j, cls in enumerate(classes)}
        prob_records.append({
            "code": code,
            "date": date,
            "true_label": true_label,
            "prob_up": round(prob_dict.get(1, 0) * 100, 2),
            "prob_down": round(prob_dict.get(-1, 0) * 100, 2),
            "prob_flat": round(prob_dict.get(0, 0) * 100, 2)
        })

    return rules_text, pd.DataFrame(prob_records)
