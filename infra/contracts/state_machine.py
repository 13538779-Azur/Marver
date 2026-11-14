# -*- coding: utf-8 -*-
"""state_machine.py —— 状态机与流程节点核心契约"""
from enum import Enum
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field

# 1. 基础状态枚举（所有状态机通用的四大态）
class BaseState(str, Enum):
    IDLE = "idle"           # 初始态/待命
    RUNNING = "running"     # 运行态/处理中
    PAUSED = "paused"       # 扩展态/挂起
    SUCCESS = "success"     # 成功/完成
    FAILED = "failed"       # 失败/异常

# 2. 节点契约（定义每个“小白盒”的行为特征）
class NodeContract(BaseModel):
    node_id: str = Field(..., description="节点唯一标识，如 'fetch_data', 'write_db'")
    name: str = Field(..., description="节点显示名称")
    
    # 核心行为约束
    can_pause: bool = Field(default=True, description="该节点运行中是否允许挂起/中止")
    
    # 回退策略：失败或中止后去哪？
    # 如: 'edit' (退回编辑态), 'previous_node' (打回上一步), 'terminal' (原地终止无法重试)
    rollback_target: str = Field(default="edit", description="失败或中止后的回退目标")
    
    timeout_seconds: int = Field(default=3600, description="超时时间，防止节点永久卡死")

# 3. 状态机实例契约（记录流水线的真实物理状态）
class MachineInstance(BaseModel):
    machine_type: str = Field(..., description="状态机类型，如 'asset_rebuild', 'qlib_train'")
    instance_id: str = Field(..., description="本次实例的唯一ID (如 run_id)")
    
    current_node: str = Field(..., description="当前正在执行的节点 ID")
    state: BaseState = Field(default=BaseState.IDLE, description="当前基础状态")
    
    # 上下文数据（白盒化的关键，记录进度、错误信息等）
    progress: float = Field(default=0.0, description="进度 0.0 ~ 1.0")
    message: str = Field(default="", description="当前状态反馈信息")
    context: Dict[str, Any] = Field(default_factory=dict, description="断点续传所需的上下文数据")