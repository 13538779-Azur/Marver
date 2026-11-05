# -*- coding: utf-8 -*-
"""工厂算子注册中心"""
OPERATOR_REGISTRY = {}
FEATURE_REGISTRY = {}  # 自动收集所有被声明的输出字段

def register_operator(name: str):
    """装饰器：将函数注册到全局调度中心"""
    def decorator(func):
        OPERATOR_REGISTRY[name] = func
        return func
    return decorator

def register_outputs(features: list):
    """装饰器：将函数产出的字段名注册到全局特征中心"""
    def decorator(func):
        for f in features:
            FEATURE_REGISTRY[f] = {"origin": func.__name__}
        return func
    return decorator
