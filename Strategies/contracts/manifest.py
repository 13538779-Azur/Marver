# -*- coding: utf-8 -*-
"""
Marver 流水线特征契约 (Feature Contract)
用于指导前端渲染表格列名，以及 T03 阶段拼接 Parquet 宽表
"""

PIPELINE_MANIFEST = {
    # T02 锚点
    "T02_01_d0x_date": {"name": "D0x 底部日期", "dtype": "date"},
    "T02_01_d0x_low": {"name": "D0x 最低价", "dtype": "float"},
    "T02_02_d1_date": {"name": "D1 拐点日期", "dtype": "date"},
    "T02_03_d2_date": {"name": "D2 地量日期", "dtype": "date"},
    "T02_04_pd2_start_date": {"name": "PD2 开始日期", "dtype": "date"},
    
    # T02 回写与防伪
    "T02_04_Backwrite_mkt_cap": {"name": "真实市值", "dtype": "float"},
    "T02_04_Verify_D0x_status": {"name": "D0x 真伪状态", "dtype": "str"},
    "T02_05_Verify_D3_status": {"name": "D3 防线状态", "dtype": "str"},
    
    # T02 信号与买点
    "T02_05_d3_date": {"name": "D3 信号日期", "dtype": "date"},
    "T02_06_t_date": {"name": "T 日主升浪日期", "dtype": "date"},
    "T02_07_buy_date": {"name": "T-1 最佳买点日期", "dtype": "date"},
    
    # T03 滚动统计
    "T03_Roll_01_pd1_len": {"name": "PD1(下跌期)长度", "dtype": "int"},
    "T03_Roll_01_pd2_len": {"name": "PD2(地量期)长度", "dtype": "int"},
    "T03_Roll_01_pd2_mean_tr": {"name": "PD2 换手率均值", "dtype": "float"},
    "T03_Roll_01_pd2_var_tr": {"name": "PD2 换手率方差", "dtype": "float"},
    "T03_Roll_01_cv_ratio": {"name": "波动收敛度(CV比值)", "dtype": "float"}
}
