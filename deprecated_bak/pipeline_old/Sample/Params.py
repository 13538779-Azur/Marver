# -*- coding: utf-8 -*-
PARAMS = {
    "max_depth":        {"value": 3,   "dtype": "int"},
    "min_samples_leaf": {"value": 5,   "dtype": "int"},
    "train_ratio":      {"value": 0.8, "dtype": "float"},
    "label_type":       {"value": "micro", "dtype": "str"},
}

def get_params(override=None) -> dict:
    p = {k: v["value"] for k, v in PARAMS.items()}
    if override:
        p.update(override)
    return p
