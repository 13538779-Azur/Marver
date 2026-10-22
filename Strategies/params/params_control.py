# -*- coding: utf-8 -*-
from infrastructure.core import db_io
from Strategies.params.global_params import DEFAULT_GLOBAL
from Strategies.params.sample_input_params import DEFAULT_SAMPLEINPUT

def _merge_params(defaults: dict, table_name: str) -> dict:
    params = defaults.copy()
    try:
        db_params = db_io.load_params(table_name) or {}
        for k, v in db_params.items():
            if k in params:
                if v == "None" or v is None: params[k] = None
                elif isinstance(params[k], float): params[k] = float(v)
                elif isinstance(params[k], int): params[k] = int(v)
                else: params[k] = v
    except Exception as e:
        pass
    return params

def get_global_params() -> dict:
    return _merge_params(DEFAULT_GLOBAL, "Global_Eval")

def get_sampleinput_params(strategy_id: str = "single_down_v1") -> dict:
    return _merge_params(DEFAULT_SAMPLEINPUT, "params_SampleInput")

def get_all_params() -> dict:
    return {**get_global_params(), **get_sampleinput_params()}
