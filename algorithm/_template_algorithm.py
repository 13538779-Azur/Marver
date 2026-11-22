# -*- coding: utf-8 -*-
"""【唯一模板】_template_algorithm.py

文件名以 _ 开头 → 扫描器跳过，永不注册。

一份文件 = 一份署名。模块级 __contract__ 是一份 json，键就是函数名。

一、署名规则
  1 该文件里每一个顶层函数，都必须在 json 里有一个键——不看有没有下划线。
  2 json 键集合必须等于"该文件全部顶层函数名"集合，悬空与未署名都由 schema 报。
  3 文件里不 import 任何装配器、不写装饰器；装配由 scan → registry → schema 完成。
  4 过滤只对文件名：_ 开头的文件不注册；函数名带下划线照样署名。

二、身份与查重
  身份 = 函数名（全库唯一）。路径只用于定位文件，不写进 DAG。
  一个文件可以有多个函数、多个署名（几百个算子按文件管理不现实）。

三、slot
  留空 ""  = 纯函数（指标、工具），不成节点。
  填位点    = 算子，成节点（如 "anchor.d0"）。

四、字段（只能这八个，多一个就报错）
  display_name / slot / status / guard / params / emit / depend_on / rules
  status: draft / modified / active / retired（人只写 draft）
  guard : raise / empty / both

五、两个列表字段的写法（这是本模板的重点）
  emit     写全：本函数产出的每一个字段都在里面；不产数据则写 []
  depend_on 只写关键依赖：非要哪些字段才成立才列出来，不必穷举；无依赖写 []

六、复制方法
  复制到 algorithm/<type>/<group>/<业务名>.py → 改 json → 改实现 → 跑 registry。
"""
from __future__ import annotations

# ── 一份署名：键＝函数名，值＝该函数契约（纯字面量，不能有变量/f-string/条件）──
__contract__ = {
    # 算子示例：slot 有值 → 成节点；emit 写全，depend_on 只列关键
    "your_operator_name": {
        "display_name": "中文显示名",
        "slot": "anchor.demo",
        "status": "draft",
        "guard": "raise",
        "params": {"group_name": ["item1", "item2"]},
        "emit": ["out_a", "out_b", "out_c"],
        "depend_on": ["close"],
        "rules": [],
    },
    # 纯函数示例：slot 留空 → 不成节点；产出一列，被别的文件 import
    "your_function_name": {
        "display_name": "中文显示名",
        "slot": "",
        "status": "draft",
        "guard": "raise",
        "params": {"window": [5, 10, 20]},
        "emit": ["out_d"],
        "depend_on": ["close"],
        "rules": [],
    },
    # 工具/实现细节示例：不产数据，emit 写空；函数名带下划线也照样署名
    "_your_helper": {
        "display_name": "内部工具",
        "slot": "",
        "status": "draft",
        "guard": "empty",
        "params": {},
        "emit": [],
        "depend_on": [],
        "rules": [],
    },
}


# ── 实现：函数名必须与上面的键一一对应，且每个顶层函数都要有键 ─────
def your_operator_name(context, params):
    """算子：通常一个主实现 + 若干辅助函数。"""
    raise NotImplementedError


def your_function_name(context, params):
    """纯函数（指标/工具）：可被其他算子 import。"""
    raise NotImplementedError


def _your_helper(frame):
    """内部工具：不产数据，emit 为 []。"""
    raise NotImplementedError
