# -*- coding: utf-8 -*-
"""_template_operator.py —— 节点模板（`_` 前缀，不注册）
algorithm/template_operator.py

节点 vs 函数（两件事，别混）
  节点   operators/ 下的顶层函数，注册即节点，可进 DAG 编排
          · 一个文件恰好 1 个顶层函数；辅助逻辑一律内置成嵌套函数
          · slot 可选：填了点分小写名表示候选位点；并行步骤可留空
  函数   calculators/ analysis/ labels/ 下的顶层函数，可一文件多函数
          · 每个函数各自一份契约，slot 必须为空（有 slot 就报错）

一个函数一份契约，契约紧跟函数体：def X 之后紧跟 X.__contract__ = {...}
没有集合、没有用函数名做键的索引。

八个字段，一个不多一个不少
  display_name  非空字符串
  slot          位置标签（点分小写）或空串；节点与否由路径 type 决定，不由 slot 决定
  status        draft / modified / active / retired，人只写 draft
  guard         raise / empty / both
  params        dict，给人看，不参与执行
  emit          产出的列名清单，不许为空（不产列的工具也要给那个值起名）
  depend_on     关键依赖的函数名清单（跨文件也写函数名，不写路径）
  rules         list

禁止：装饰器、import 装配器、函数名重名、同文件第二个顶层函数。
"""
import pandas as pd


def _template_node(df: pd.DataFrame, n: int = 5, overwrite: bool = False) -> pd.DataFrame:
    """示例节点：close 平滑后写 sample_value；辅助函数内置，不占顶层。"""
    def smooth(frame, window):
        return frame["close"].rolling(window, min_periods=1).mean().round(4)

    if not overwrite and "sample_value" in df.columns:
        return df
    df = df.copy()
    df["sample_value"] = smooth(df, n)
    return df


_template_node.__contract__ = {
    "display_name": "模板节点",
    "slot": "demo.sample",
    "status": "draft",
    "guard": "raise",
    "params": {"n": "窗口长度，默认 5", "overwrite": "是否覆盖已有列"},
    "emit": ["sample_value"],
    "depend_on": [],
    "rules": ["只写 sample_value 一列", "窗口长度取 params.n"],
}
