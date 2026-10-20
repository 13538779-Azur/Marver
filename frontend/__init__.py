# -*- coding: utf-8 -*-
# 暴露参数接口
from .params_control import get_global_params, get_sampleinput_params, get_all_params

# 注册评估器 (后续把 common/pipeline 里的函数都放进来)
# from .common.evaluate_base import evaluate_base
# from .pipeline.evaluate_shape import evaluate_shape

EVALUATORS = [
    # evaluate_base,
    # evaluate_shape,
]
