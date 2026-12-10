# -*- coding: utf-8 -*-

"""task_control.py —— 全局停止信号

role: 全局停止信号的唯一持有者：一个 threading.Event + 三个开关
not_do: 不调度、不杀线程、不判业务；只管一个信号，谁想知道谁问
surface: STOP_EVENT；request_stop()；clear_stop()；is_stop_requested()
debt: 只有 api_sync_data 与 sync_data/task_runner 在用；processing.runner 未接入，run_dag 逐票、run 逐步都没有 is_stop_requested 检查点，前端中止仅断连、后端照跑到底（待向量化批次一起接）
"""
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
