# Factory/contracts/node_specs.py

NODE_SPECS = {
    "fetch_data": {
        "name": "获取数据",
        "category": "基础数据",
        "inputs": [], 
        "outputs": ["df"],
        "params": [
            {"key": "code", "label": "股票代码", "type": "string", "default": "600272"}
        ]
    },
    "find_d0": {
        "name": "寻找D0",
        "category": "锚点寻找",
        "inputs": ["df"],
        "outputs": ["d0_idx", "d0_date", "d0_close", "d0_ma60", "has_d0"],
        "params": []
    },
    "find_d1": {
        "name": "寻找D1",
        "category": "锚点寻找",
        "inputs": ["df", "d0_idx"],
        "outputs": ["d1_idx", "d1_date", "d1_ma60", "d1_d0_days", "main_class", "d0_d1_gain", "has_d1"],
        "params": []
    },
    "find_d5": {
        "name": "寻找D5",
        "category": "锚点寻找",
        "inputs": ["df", "d0_idx"],
        "outputs": ["d5_idx", "d5_date", "d5_close", "d0_d5_gain", "has_d5"],
        "params": []
    },
    "calc_return": {
        "name": "计算收益",
        "category": "特征计算",
        "inputs": ["df", "d0_idx", "d5_idx"],
        "outputs": ["cum_return"],
        "params": []
    },
    "eval_basic": {
        "name": "基本面评估",
        "category": "基础评价",
        "inputs": ["d0_close"], 
        "outputs": ["share_cap_zone", "d0_close_zone", "mkt_cap_zone", "share_cap_value", "mkt_cap_value"],
        "params": [
            {"key": "share_cap_min_core", "label": "股本合理下限", "type": "number", "default": 1.0},
            {"key": "share_cap_min_edge", "label": "股本对抗下限", "type": "number", "default": 0.5},
            {"key": "share_cap_max_core", "label": "股本合理上限", "type": "number", "default": 50.0},
            {"key": "share_cap_max_edge", "label": "股本对抗上限", "type": "number", "default": 60.0},
            {"key": "mkt_cap_min_core", "label": "市值合理下限", "type": "number", "default": 10.0},
            {"key": "mkt_cap_min_edge", "label": "市值对抗下限", "type": "number", "default": 5.0},
            {"key": "mkt_cap_max_core", "label": "市值合理上限", "type": "number", "default": 240.0},
            {"key": "mkt_cap_max_edge", "label": "市值对抗上限", "type": "number", "default": 300.0},
            {"key": "d0_close_min_core", "label": "股价合理下限", "type": "number", "default": 2.0},
            {"key": "d0_close_min_edge", "label": "股价对抗下限", "type": "number", "default": 1.0},
            {"key": "d0_close_max_core", "label": "股价合理上限", "type": "number", "default": 100.0},
            {"key": "d0_close_max_edge", "label": "股价对抗上限", "type": "number", "default": 200.0}
        ]
    }
}