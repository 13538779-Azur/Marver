# -*- coding: utf-8 -*-
import threading

# 全局停止事件
STOP_EVENT = threading.Event()

def request_stop():
    """请求停止任务"""
    STOP_EVENT.set()

def clear_stop():
    """任务开始前清理信号"""
    STOP_EVENT.clear()

def is_stop_requested() -> bool:
    """检查是否收到停止信号"""
    return STOP_EVENT.is_set()
