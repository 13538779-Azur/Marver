# -*- coding: utf-8 -*-
"""样本输入参数默认值 (对应 DB: params_SampleInput)"""

DEFAULT_SAMPLE_PROCESS = {
    # 形态与阶段
    "n_back_low": 60, "min_d1_gap": 30, "ta_window": 20, "pd2_length": 20, "x_days": 5,
    # 异动信号
    "a_chg": 4.5, "a_ratio_lo": 0.8, "a_ratio_hi": 2.0, "b_chg_3d": 7.5, "b_ratio_lo": 1.0, "b_ratio_hi": 1.5,
    # 流通股本
    "share_cap_min_limit": 1.0, "share_cap_max_limit": 50.0, "share_cap_ref_low": 2.0, "share_cap_ref_high": 20.0,
    # 阶段低价
    "stage_low_min_limit": 1.0, "stage_low_max_limit": 50.0, "stage_low_ref_low": 2.5, "stage_low_ref_high": 25.0,
    # 流通市值
    "mkt_cap_min_limit": 0.75, "mkt_cap_max_limit": 240.0, "mkt_cap_ref_low": 10.0, "mkt_cap_ref_high": 60.0,
    # 主升浪校验 (之前遗失的)
    "rally_min_cum_gain": 20.0,
    "rally_window_n": 3,
}
