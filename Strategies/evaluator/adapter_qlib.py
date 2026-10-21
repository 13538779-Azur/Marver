# -*- coding: utf-8 -*-
"""evaluator/adapter_qlib.py —— Qlib/模型对接插口"""
from sklearn.tree import DecisionTreeClassifier, export_text

def train_decision_tree(df_ml, buy_idx):
    """
    训练决策树并提取规则
    :param df_ml: 包含 x_ratio, y_change 等特征的 DataFrame
    :param buy_idx: 最佳买点在 df_ml 中的索引
    :return: rules_text (str)
    """
    df_ml = df_ml.copy()
    df_ml['label_buy'] = 0
    if buy_idx in df_ml.index:
        df_ml.loc[buy_idx, 'label_buy'] = 1
    
    if len(df_ml) > 10 and df_ml['label_buy'].sum() > 0:
        X = df_ml[['x_ratio', 'y_change']]
        y = df_ml['label_buy']
        clf = DecisionTreeClassifier(max_depth=3, class_weight='balanced', random_state=42)
        clf.fit(X, y)
        return export_text(clf, feature_names=['x_ratio', 'y_change'], decimals=3)
    return "未提取到有效规则"
