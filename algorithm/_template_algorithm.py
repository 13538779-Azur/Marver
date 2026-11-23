# -*- coding: utf-8 -*-
"""_template_algorithm.py —— 契约模板（`_` 前缀文件，不注册）

一个函数一份契约，契约直接绑在函数上：def X 之后紧跟 X.__contract__ = {...}
没有集合、没有用函数名做键的索引。

八个字段，一个不多一个不少
  display_name  非空字符串
  slot          可选位点/候选标记（点分小写）；空串 = 无二义。是否为节点由路径 type 决定：
                operators/ 下注册即节点，calculators/、labels/ 下只是函数
  status        draft / modified / active / retired，人只写 draft
  guard         raise / empty / both
  params        dict，给人看，不参与执行
  emit          产出的列名清单，不许为空（不产列的工具也要给那个值起名）
  depend_on     关键依赖的函数名清单（跨文件也写函数名，不写路径）
  rules         list

禁止：装饰器、import 装配器、函数名重名。
"""
import pandas as pd

# ==================== 算子示例（operators/ 下即节点；slot 填了表示有候选位点） ====================
def _template_node(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """示例算子：源列 -> 一列结果。"""
    if not overwrite and "sample_value" in df.columns:
        return df
    df["sample_value"] = df["close"].round(4)
    return df


_template_node.__contract__ = {
    "display_name": "模板算子",
    "slot": "demo.sample",
    "status": "draft",
    "guard": "raise",
    "params": {"overwrite": "是否覆盖已有列"},
    "emit": ["sample_value"],
    "depend_on": [],
    "rules": ["只写 sample_value 一列"],
}

# ==================== 函数示例（calculators/ 下不是节点，slot 空） ====================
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
    "rules": ["不成节点，供同文件其他函数调用"],
}
