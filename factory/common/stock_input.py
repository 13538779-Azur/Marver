# -*- coding: utf-8 -*-
"""
stock_input.py —— 股票池输入管理
职责：
1. 统一接收单票、股票池、全市场三种模式的输入。
2. 返回标准结构 {"mode": str, "codes": list}
"""
import os
from infra.core import db

def resolve_stock_input(mode: str, codes: list = None, filepath: str = None) -> dict:
    """
    解析输入参数，返回统一的股票池结构。
    :param mode: "single" | "group" | "full_market"
    :param codes: 当 mode="single" 或 "group" 时提供
    :param filepath: 当 mode="group" 且未提供 codes 时，从文件读取
    """
    if mode == "full_market":
        rows = db.query("SELECT DISTINCT code FROM User_daily")
        all_codes = [str(r['code']).strip() for r in rows if r['code']]
        return {"mode": "full_market", "codes": all_codes}

    elif mode == "single":
        if not codes or len(codes) != 1:
            raise ValueError("❌ single 模式必须且只能提供一个 code")
        return {"mode": "single", "codes": [str(codes[0]).strip()]}

    elif mode == "group":
        if not codes and filepath:
            if not os.path.exists(filepath):
                raise FileNotFoundError(f"❌ 找不到股票池文件: {filepath}")
            with open(filepath, 'r', encoding='utf-8') as f:
                codes = [line.strip() for line in f if line.strip() and not line.startswith('#')]
        if not codes:
            raise ValueError("❌ group 模式必须提供 codes 列表或有效的 filepath")
        return {"mode": "group", "codes": [str(c).strip() for c in codes]}

    else:
        raise ValueError(f"❌ 未知的输入模式: {mode}")
