import qlib
from qlib.data import D
from qlib.config import REG_CN
from sklearn.cluster import KMeans
import pandas as pd
import numpy as np

def main():
    # 1. 初始化并读取数据
    qlib.init(provider_uri="./factory/data/qlib_bin", region=REG_CN)
    instruments = ["000002", "600000"]
    fields = ["$close", "$volume", "$turnover"]
    
    df = D.features(instruments, fields, start_time="2024-11-01", end_time="2026-10-17")
    
    # 2. 构造机器要找的“量价特征”
    # 特征1：每日涨幅 (收盘价变化率)
    # 特征2：换手率 (绝对量能)
    df['return'] = df.groupby('instrument')['$close'].pct_change()
    df = df.dropna() # 去掉第一天的NaN
    
    # 我们挑选 涨幅、换手率 作为聚类特征
    X = df[['return', '$turnover']].values
    
    # 标准化（消除量纲影响）
    X = (X - X.mean(axis=0)) / X.std(axis=0)
    
    # 3. 机器找结构（KMeans 聚成 3 类）
    print("⏳ 正在进行无监督聚类...")
    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    df['cluster'] = kmeans.fit_predict(X)
    
    print("✅ 聚类完成！机器找出的分类样本：")
    print(df[['$close', '$turnover', 'return', 'cluster']].head(10))
    
    # 看每一类的平均涨幅和换手率
    summary = df.groupby('cluster')[['return', '$turnover']].mean()
    print("\n各聚类中心的特征均值：")
    print(summary)

if __name__ == '__main__':
    main()
