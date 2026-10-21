### params_control.py 接入工单 JSON 参数读取
def get_sampleinput_params(strategy_id: str = "V型反转基类") -> dict:
    """获取样本输入参数（优先从本地工单 JSON 加载，失败则用默认值兜底）"""
    from Strategies.work_orders import get_work_order_params
    
    # 1. 先拿代码里的默认参数
    params = _merge_params(DEFAULT_SAMPLEINPUT, "params_SampleInput")
    
    # 2. 尝试从本地工单加载覆盖
    if strategy_id:
        wo_params = get_work_order_params(strategy_id)
        if wo_params:
            for k, v in wo_params.items():
                if k in params:
                    # 强类型转换覆盖
                    if v == "None" or v is None:
                        params[k] = None
                    elif isinstance(params[k], float):
                        params[k] = float(v)
                    elif isinstance(params[k], int):
                        params[k] = int(v)
                    else:
                        params[k] = v
                else:
                    # 如果工单里带来了新参数（比如严格模式开关），直接塞进去
                    params[k] = v
    return params