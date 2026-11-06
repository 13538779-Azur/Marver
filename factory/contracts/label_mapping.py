# factory/contracts/label_mapping.py

LABEL_MAP = {
    "kline_classify": {
        "body_ratio_max":       {"display": "实体 > 66.6% (主导)", "default": 66.66},
        "body_ratio_valid_max": {"display": "实体 > 50% (明确)",     "default": 50.0},
        "body_ratio_valid":     {"display": "实体 > 33.3% (均衡)",   "default": 33.33},
        "body_ratio_valid_min": {"display": "实体 > 5% (偏弱)",      "default": 5.0},
        "body_ratio_min":       {"display": "实体 > 0% (极弱)", "default": 0.01},
        "body_ratio_zero":      {"display": "实体 = 0% (无)",   "default": 0},
        "shadow_ratio_max":       {"display": "上影/下影 >= 2.0 (极长上影)", "default": 2.0},
        "shadow_ratio_valid_max": {"display": "上影/下影 >= 1.25 (偏长上影)", "default": 1.25},
        "shadow_ratio_valid_min": {"display": "上影/下影 >= 0.8 (均衡)",     "default": 0.8},
        "shadow_ratio_min":       {"display": "上影/下影 >= 0.5 (偏长下影)", "default": 0.5},
        "shadow_ratio_zero":     {"display": "上影/下影 < 0.5 (极长下影)",  "default": 0.0},
    }
}