# -*- coding: utf-8 -*-
"""
【函数模板使用说明】
1. 复制本文件到目标目录，重命名为你的业务文件名（如 find_d6.py）。
2. 函数名全局唯一。
3. 依赖字段先查 asset_registry 已有函数，尽量在已有函数上增加输出。
4. inputs 只写流程中的关键依赖字段；df、code 默认存在，不写。
   outputs 是函数内部新算出的字段（即使基于 inputs 派生，也属于 outputs）。
5. 测试阶段：装饰器前加 # 注释掉，测试统一走 test_runner。
   测试通过后去掉 # 重新 import，触发登记。

【category 说明】
category 是 dict，三键必填：
  type  : 第一层大类（function）
  kind  : 第二层子类（calculate / act / verify / evaluate / classify）
  group : 第三层业务分组（anchors / basic_assessment / indicators ...）
"""
import pandas as pd
from infra.contracts.registry import declarer


@declarer(
    name="你的函数名",
    display_name="中文显示名",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["上游关键字段"],
    outputs=["result_xxx"]
)
def 你的函数名(context, params):
    df = context.get("df")
    if df is None or df.empty:
        raise ValueError("❌ 缺少输入: df")
    return {"result_xxx": 0.0}
