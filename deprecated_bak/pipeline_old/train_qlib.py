# -*- coding: utf-8 -*-
import pandas as pd
import numpy as np
import qlib
from qlib.data.dataset import DatasetH
from qlib.data.dataset.handler import DataHandlerLP
from qlib.contrib.model.gbdt import LGBModel
import os
import sys

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(_current_dir, '../../'))
sys.path.insert(0, ROOT_DIR)

def train_single_stock_model(code="605179"):
    print(f"--- 开始加载 {code} 的特征矩阵 ---")
    parquet_path = os.path.join(ROOT_DIR, "data", "matrix", f"{code}_T03_matrix.parquet")
    
    if not os.path.exists(parquet_path):
        print(f"⚠️ 未找到 {parquet_path}，请先运行 T03_daily_matrix.py")
        return

    df = pd.read_parquet(parquet_path)
    
    # 1. 数据预处理：转换日期格式以适配 Qlib
    df['datetime'] = pd.to_datetime(df['日期'])
    df['instrument'] = code
    
    # 将 Stage (分类变量) 转换为数值 (One-Hot 或者直接映射)
    # 这里用简单的字典映射
    stage_map = {'None': 0, 'PD1': 1, 'PD2': 2, 'Pullback': 3, 'Rally': 4}
    df['stage_val'] = df['Stage'].map(stage_map)
    
    # 特征列 (X)
    feature_cols = ['x_ratio', 'y_change', 'stage_val']
    
    # 标签列 (Y)
    # 我们以 label_buy 作为目标，预测哪一天是 T-1（最佳买点）
    label_col = 'label_buy'
    
    # 过滤掉无用的行 (比如 Rally 阶段之后的)
    # 确保有标签可以学
    df = df.dropna(subset=feature_cols + [label_col])
    
    print(f"总数据量: {len(df)} 行, 正样本数 (买点): {df[label_col].sum()}")
    
    if df[label_col].sum() == 0:
        print("⚠️ 数据中没有正样本 (买点)，无法训练。")
        return

    # 2. 构建 Qlib 的 Pandas 数据格式
    # Qlib 要求双重索引：datetime 和 instrument
    df = df.set_index(['datetime', 'instrument'])
    
    # 划分训练集和测试集 (由于只有一支股票，我们简单按时间切分)
    # 前 70% 作为训练，后 30% 作为测试
    split_idx = int(len(df) * 0.7)
    train_df = df.iloc[:split_idx]
    test_df = df.iloc[split_idx:]
    
    # Qlib 需要把 DataFrame 打包成 DataHandler
    # 这里我们手动拼接回单层索引的 DataFrame 供 Qlib 的 handler 使用
    train_data = train_df.reset_index().set_index('datetime')
    test_data = test_df.reset_index().set_index('datetime')
    
    # 合并成一个大表
    full_df = pd.concat([train_data, test_data])
    
    # 构造特征和标签的 DataFrame
    X = full_df[feature_cols].copy()
    Y = full_df[[label_col]].copy()
    
    # 创建 Qlib Dataset
    # 注意：单股数据直接跑 LightGBM 会报错（因为 Qlib 假设有横截面），
    # 这里我们绕过 Qlib 的 DataHandler，直接用 Qlib 里的 LGBModel 来训练
    # 因为 LGBModel 底层就是一个 LightGBM
    
    from lightgbm import LGBMClassifier
    from sklearn.metrics import classification_report
    
    print("\n=== 开始训练 LightGBM (Qlib 底层默认模型) ===")
    model = LGBMClassifier(
        n_estimators=100,
        max_depth=3,
        learning_rate=0.05,
        class_weight='balanced', # 处理正负样本不平衡
        random_state=42
    )
    
    X_train, Y_train = X.iloc[:split_idx], Y.iloc[:split_idx].values.ravel()
    X_test, Y_test = X.iloc[split_idx:], Y.iloc[split_idx:].values.ravel()
    
    model.fit(X_train, Y_train)
    
    # 3. 输出特征重要性和评估
    print("\n=== 特征重要性 (Feature Importance) ===")
    for f, imp in zip(feature_cols, model.feature_importances_):
        print(f"{f}: {imp:.4f}")
        
    print("\n=== 测试集预测报告 ===")
    if len(np.unique(Y_test)) > 1:
        preds = model.predict(X_test)
        print(classification_report(Y_test, preds))
    else:
        print("测试集中只有单一类别，无法生成完整报告。")

if __name__ == "__main__":
    train_single_stock_model("605179")
