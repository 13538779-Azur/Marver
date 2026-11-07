# -*- coding: utf-8 -*-
"""
策略参数总控中心
职责：读取代码默认值、MySQL 参数、本地工单，按优先级合并后返回。
"""
from factory.params.global_params import DEFAULT_GLOBAL
from factory.params.sample_process_params import DEFAULT_SAMPLE_PROCESS
from infra.core import db
from factory.common import temp
from factory.work_order import get_work_order_params

def _clean_merge(base_params: dict, override_params: dict) -> dict:
    """内部方法：将 override 字典里的有效值覆盖到 base 字典"""
    if not override_params:
        return base_params
        
    for k, v in override_params.items():
        # 🚨 核心：跳过空值，绝不覆盖原有默认值
        if v == "None" or v is None or v == "":
            continue
        elif isinstance(v, (int, float)):
            base_params[k] = v
        elif isinstance(v, str) and v.replace('.', '', 1).replace('-', '', 1).isdigit():
            base_params[k] = float(v) if '.' in v else int(v)
        else:
            base_params[k] = v
    return base_params

def get_global_params() -> dict:
    """获取全局参数 (供 common/ 使用)"""
    params = DEFAULT_GLOBAL.copy()
    try:
        db_params = temp.load_params("Global_Eval")
        _clean_merge(params, db_params)
    except Exception as e:
        print(f"[params_control] 读取 Global_Eval 失败: {e}")
    return params

def get_sample_process_params(strategy_id: str = "V型反转基类") -> dict:
    """获取样本输入参数（优先级：工作单 JSON > MySQL 全局参数 > 代码默认值）"""
    # 1. 先合并代码里的全局默认值和样本默认值
    params = {**DEFAULT_GLOBAL, **DEFAULT_SAMPLE_PROCESS}
    
    # 2. 用 MySQL 里的全局参数覆盖
    try:
        db_params = temp.load_params("Global_Eval")
        _clean_merge(params, db_params)
    except Exception as e:
        print(f"[params_control] 读取 MySQL Global_Eval 失败: {e}")
    
    # 3. 用本地工单参数覆盖 (优先级最高)
    if strategy_id:
        wo_params = get_work_order_params(strategy_id)
        _clean_merge(params, wo_params)
                    
    return params

def get_all_params() -> dict:
    """获取全量合并参数 (给流水线引擎用)"""
    return {**get_global_params(), **get_sample_process_params()}
