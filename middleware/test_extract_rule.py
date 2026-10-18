import qlib
from qlib.data import D
from qlib.config import REG_CN
from sklearn.cluster import KMeans
from sklearn.tree import DecisionTreeClassifier, export_text
import pandas as pd
import numpy as np

def main():
    qlib.init(provider_uri="./factory/data/qlib_bin", region=REG_CN)
    df = D.features(["000002", "600000"], ["$close", "$turnover"], start_time="2024-11-01", end_time="2026-10-17")
    
    df['return'] = df.groupby('instrument')['$close'].pct_change()
    df = df.dropna()
    
    X = df[['return', '$turnover']].values
    X_norm = (X - X.mean(axis=0)) / X.std(axis=0)
    
    # 1. 机器聚类 (黑盒)
    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    y_cluster = kmeans.fit_predict(X_norm)
    
    # 2. 提取规则 (白盒)
    print("⏳ 正在提取决策树规则...")
    # 限制树的深度为2，这样规则不会太长
    tree = DecisionTreeClassifier(max_depth=2, random_state=42)
    tree.fit(X, y_cluster) # 注意：这里用原始特征训练，出来的阈值才有实际意义
    
    print("\n✅ 机器提取的 If-Else 规则 (即：特征阈值)：")
    print(export_text(tree, feature_names=['return', 'turnover'], decimals=3))

if __name__ == '__main__':
    main()
