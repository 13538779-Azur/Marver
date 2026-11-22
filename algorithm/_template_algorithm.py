# -*- coding: utf-8 -*-
"""【唯一模板】_template_algorithm.py

文件名以 _ 开头 → 扫描器跳过，永不注册。

一份文件 = 一份署名。模块级 __contract__ 是一份 json，键就是函数名。

一、署名规则
  1. 不以下划线开头的顶层函数，必须在 json 里有一个键；多函数就多键。
  2. 下划线开头的顶层函数是辅助函数：不进 json、只在本文件内用。
  3. json 键集合必须与"非下划线顶层函数名"集合完全相等，否则 schema 报错。
  4. 文件里不 import 任何装配器、不写装饰器；装配由 scan → registry → schema 完成。

二、身份
  type / group / id 由路径与键派生，不写进 json。
  算法身份 = (文件路径, 键)。

三、slot
  留空 ""  = 纯函数（指标、工具），不成节点。
  填位点    = 算子，成节点（如 "anchor.d0"）。

四、字段（只能这七个，多一个就报错）
  display_name / slot / status / guard / params / emit / rules
  status: draft / modified / active / retired（人只写 draft）
  guard : raise / empty / both

五、复制方法
  复制到 algorithm/<type>/<group>/<业务名>.py → 改 json → 改实现 → 跑 registry。
"""
from __future__ import annotations

# ── 一份署名：键＝函数名，值＝该函数契约（纯字面量，不能有变量/f-string/条件）──
__contract__ = {
    # 算子示例：slot 有值 → 成节点
    "your_operator_name": {
        "display_name": "中文显示名",
        "slot": "anchor.demo",
        "status": "draft",
        "guard": "raise",
        "params": {"group_name": ["item1", "item2"]},
        "emit": ["out1", "out2"],
        "rules": [],
    },
    # 纯函数示例：slot 留空 → 不成节点，可被别的文件 import
    "your_function_name": {
        "display_name": "中文显示名",
        "slot": "",
        "status": "draft",
        "guard": "raise",
        "params": {"window": [5, 10, 20]},
        "emit": ["out3"],
        "rules": [],
    },
}


# ── 实现：函数名必须与上面的键一一对应 ─────────────────────
def your_operator_name(context, params):
    """一个算子：通常一个主实现 + 若干下划线辅助函数。"""
    raise NotImplementedError


def your_function_name(context, params):
    """一个纯函数（指标/工具）：可被其他算子 import。"""
    raise NotImplementedError


# ── 辅助函数：下划线开头，不署名、不外露 ─────────────────────
def _helper(frame, window):
    raise NotImplementedError
