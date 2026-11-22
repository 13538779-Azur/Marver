# -*- coding: utf-8 -*-
"""【算子模板】严禁导入、严禁登记。

使用步骤
1. 复制本文件到目标分组目录，重命名为业务文件名（如 find_d6.py）。
2. 函数名全局唯一 —— id 由函数名派生，改名等于新建节点。
3. 只改 __contract__ 的取值与函数实现，不改结构、不删字段。
4. 测试期 status 置 draft；测试通过后改 active 并取消装饰器注释。
5. inputs 只写流程关键字段；df、code 是运行时坐标，不写。
6. outputs 写函数内部新算出的字段（即使由 inputs 派生，也算 outputs）。

【category 说明】三键必填
  type  : 第一层大类（function）
  kind  : calculate / operate / verify / evaluate / classify
  group : anchors / basic_assessment / indicators / gate / score / label

【guard 说明】
  raise  入参不满足 → 抛异常（调用方错了）
  empty  业务合法但算不出 → 返回 {}（窗口不足等）
  both   两种都要用，必须在 boundary.not_does 里说明
"""
from infra.contracts.declarer import declarer

__contract__ = {
    "display_name": "中文显示名",
    "category": {"type": "function", "kind": "operate", "group": "anchors"},
    "layer": "anchor",
    "status": "draft",
    "guard": "raise",
    "ingest": [
        {"from": "dataset.df", "fields": ["placeholder_field"], "required": True},
    ],
    "params": [],
    "emit": [{"name": "placeholder_result", "type": "float"}],
    "rules": [],
    "refs": [],
    "depends_on": [],
    "invalidate": ["上游字段重算"],
    "boundary": {"does": ["占位"], "not_does": ["占位"]},
}


# 模板内装饰器必须保持注释：一旦被扫到会登记出幽灵节点。
# @declarer(__contract__)
def your_function_name(context, params):
    raise NotImplementedError
