# -*- coding: utf-8 -*-
"""工厂算子注册中心"""
OPERATOR_REGISTRY = {}

def register_operator(name: str):
    """装饰器：将函数注册到全局调度中心"""
    def decorator(func):
        OPERATOR_REGISTRY[name] = func
        return func
    return decorator
