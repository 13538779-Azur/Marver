# -*- coding: utf-8 -*-
"""【通用函数模板】严禁导入、严禁登记。复制后重命名为业务文件名。

规则
1. 函数名全局唯一（与算子共用同一 id 命名空间）。
2. 只做纯能力，不承载业务语义（不产锚点、不判流程）。
3. purity 为 false 时必须写清副作用。
4. 算子通过 refs 以 "lib.<模块>.<函数>" 引用，不得直连实现。
"""

__contract__ = {
    "display_name": "中文显示名",
    "signature": {"params": ["x", "y"], "returns": "float"},
    "purity": True,
    "eligible_for": ["calculate", "operate"],
    "boundary": {"does": ["占位"], "not_does": ["占位"]},
}


# 通用函数装饰器同样保持注释状态
# @declarer(__contract__)
def your_lib_name(x, y):
    raise NotImplementedError
