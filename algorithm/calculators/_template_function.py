# -*- coding: utf-8 -*-
"""_template_function.py —— 函数模板（`_` 前缀，不注册）[calculators]

放哪里：algorithm/calculators/<group>/<name>.py（也可 analysis/、labels/）
这里可以放多个顶层函数，每个都注册为纯函数，slot 一律空串。
"""
import pandas as pd


def _template_helper(df: pd.DataFrame, n: int = 5) -> pd.DataFrame:
    """示例工具：挂一个产出值。"""
    df["helper_value"] = df["close"].rolling(n, min_periods=1).mean().round(4)
    return df


_template_helper.__contract__ = {
    "display_name": "模板工具",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {"n": "窗口长度，默认 5"},
    "emit": ["helper_value"],
    "depend_on": [],
    "rules": ["纯函数，不进 DAG"],
}
