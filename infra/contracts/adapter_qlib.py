# -*- coding: utf-8 -*-
"""evaluator/adapter_qlib.py —— Qlib/模型对接插口"""
from sklearn.tree import DecisionTreeClassifier, export_text

def train_decision_tree(df_ml, buy_idx, feature_names=None):
    """
    训练决策树并提取规则
    :param df_ml: 包含特征列的 DataFrame
    :param buy_idx: 最佳买点在 df_ml 中的索引
    :param feature_names: 参与训练的特征列名列表
    :return: rules_text (str)
    """
    if feature_names is None:
        feature_names = ['x_ratio', 'y_change']
        
    df_ml = df_ml.copy()
    df_ml['label_buy'] = 0
    if buy_idx in df_ml.index:
        df_ml.loc[buy_idx, 'label_buy'] = 1
    
    if len(df_ml) > 10 and df_ml['label_buy'].sum() > 0:
        X = df_ml[feature_names]
        y = df_ml['label_buy']
        clf = DecisionTreeClassifier(max_depth=3, class_weight='balanced', random_state=42)
        clf.fit(X, y)
        return export_text(clf, feature_names=feature_names, decimals=3)
    return "未提取到有效规则"
