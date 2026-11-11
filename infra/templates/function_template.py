# -*- coding: utf-8 -*-
"""
【函数模板使用说明】
1. 复制本文件到目标目录，重命名为你的业务文件名（如 find_d6.py）。
2. 本文件内允许写多个函数，但必须遵守：
   - 函数名全局唯一，不能与 asset_registry 中已有函数重名。
   - 输出名（outputs）全局唯一，不能与已有字段/函数输出重名。
3. 依赖字段先查询已有函数，尽量在之前的函数增加输出。
4. 字段命名必须符合 asset_registry 已有字段命名规范，如须新增分类或字段，先询问人。
5. 测试代码不用实际注册，同样使用本格式。测试完成后进行实际注册。

【category 说明】
category 是一个 dict，描述资产归属：
  - type  : 第一层大类（function）
  - kind  : 第二层子类（calculate / act / verify / evaluate / classify）
  - group : 第三层业务分组（如 indicators / anchors / reversal），可留空 None，算法稳定后统一补
"""
import pandas as pd
from infra.contracts.registry import register_calc, register_verify, register_evaluate

# ==========================================
# 块 1：calculate 类
# ==========================================
@register_calc(
    name="你的函数名",                                   # 必填，全局唯一
    display_name="中文显示名",                           # 必填
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df", "xxx"],                              # 必填，必须是已存在的资产
    outputs=["result_xxx"]                             # 必填，全局唯一
)
def 你的函数名(context, params):
    df = context.get("df")
    if df is None or df.empty:
        raise ValueError("❌ 缺少输入: df")

    result_val = 0.0
    return {"result_xxx": result_val}


# ==========================================
# 块 2：verify 类
# ==========================================
@register_verify(
    name="verify_你的函数名",
    display_name="中文校验名",
    category={"type": "function", "kind": "verify", "group": "business_mode"},
    inputs=[],
    outputs=["is_valid", "reason"]
)
def verify_你的函数名(context, params):
    required = params.get("required")
    if not required:
        return {"is_valid": True, "reason": "未指定条件，默认放行"}
    return {"is_valid": True, "reason": "校验通过"}


# ==========================================
# 块 3：evaluate 类
# ==========================================
@register_evaluate(
    name="evaluate_你的函数名",
    display_name="中文评价名",
    category={"type": "function", "kind": "evaluate", "group": "standard_evaluator"},
    inputs=["field_name", "val", "params"],
    outputs=["zone_status"]
)
def evaluate_你的函数名(context, params):
    val = context.get("val")
    if val is None:
        raise ValueError("❌ 缺少输入: val")
    zone = "unknown"
    return {"zone_status": zone}


# ==========================================
# 本地测试块（测试时不注册，直接运行测试逻辑）
# ==========================================
if __name__ == "__main__":
    print("🧪 本地测试模式，不写入资产台账...")
    
    # 构造测试数据
    test_df = pd.DataFrame({"close": [10.0, 11.0], "volume": [100, 200]})
    test_context = {"df": test_df}
    test_params = {}
    
    # 测试 calculate
    print("测试 calculate:")
    res = 你的函数名(test_context, test_params)
    print("返回值:", res)
