# -*- coding: utf-8 -*-
"""
【业务模块：基本面综合评估】
1. 依赖字段：d0_close (来自 find_anchors), code (来自上下文或参数)
2. 输出字段：share_cap_value, mkt_cap_value, share_cap_zone, d0_close_zone, mkt_cap_zone
3. 数据来源：概要表 (float_share, 单位: 手)
4. 内部依赖：evaluate_zone (标准区间评价器)
"""
from infra.contracts.registry import register_calc
from factory.calculators.standard_evaluator import evaluate_zone
from infra.core import db

@register_calc(
    name="basic_assessment",
    display_name="基本面综合评估",
    category={"type": "function", "kind": "calculate", "group": "basic_assessment"},
    inputs=["d0_close", "code"],
    outputs=["share_cap_value", "mkt_cap_value", "share_cap_zone", "d0_close_zone", "mkt_cap_zone"]
)
def basic_assessment(context, params):
    """业务宏节点：基本面综合评估"""
    d0_close = context.get("d0_close")
    code = context.get("code") or params.get("code")
    
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    # 查概要表获取流通股本
    res = db.query(f"SELECT float_share FROM 概要 WHERE pcode = '{code}' LIMIT 1")
    if not res or res[0]['float_share'] is None:
        raise ValueError(f"❌ 概要 中找不到 {code} 或 float_share 为空")
    
    # 概要的 float_share 是"手"，除以 1e8 换算为"亿股"
    share_cap = float(res[0]['float_share']) / 1e8

    # 计算总市值 (亿)
    mkt_cap = round(share_cap * d0_close, 2)

    # 3次标准评价（对抗/边缘/合理）
    share_cap_zone = evaluate_zone("share_cap", share_cap, params)
    d0_close_zone = evaluate_zone("d0_close", d0_close, params)
    mkt_cap_zone = evaluate_zone("mkt_cap", mkt_cap, params)

    # 返回必须与 outputs 严格对齐
    return {
        "share_cap_value": share_cap,
        "mkt_cap_value": mkt_cap,
        "share_cap_zone": share_cap_zone,
        "d0_close_zone": d0_close_zone,
        "mkt_cap_zone": mkt_cap_zone
    }


# ==========================================
# 本地测试块（测试时不注册）
# ==========================================
if __name__ == "__main__":
    print("🧪 本地测试模式，不写入资产台账...")
    
    # 构造测试数据 (模拟 find_d0 的输出)
    test_context = {"d0_close": 11.57, "code": "000001"}
    test_params = {}
    
    print("测试 basic_assessment:")
    try:
        res = basic_assessment(test_context, test_params)
        print("返回值:", res)
    except Exception as e:
        print("❌ 测试失败:", e)
