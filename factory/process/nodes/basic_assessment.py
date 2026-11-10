# Factory/nodes/basic_assessment.py
from infra.contracts.registry import register_calc
from factory.process.nodes.calculators.standard_evaluator import evaluate_zone
from infra.core import db

@register_calc(
    name="basic_assessment",
    display_name="基本面综合评估",
    category="业务宏节点",
    inputs=["d0_close", "code"],
    outputs=["share_cap_value", "mkt_cap_value", "share_cap_zone", "d0_close_zone", "mkt_cap_zone"]
)
def node_basic_assessment(context, params):
    """业务宏节点：基本面综合评估"""
    d0_close = context.get("d0_close")
    code = context.get("code") or params.get("code")
    
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    res = db.query(f"SELECT 流通股本 FROM User_base WHERE 代码 = '{code}' LIMIT 1")
    if not res:
        raise ValueError(f"❌ User_base 中找不到 {code}")
    share_cap = float(res[0]['float_share'])

    mkt_cap = round(share_cap * d0_close, 2)

    # 3次标准评价（对抗/边缘/合理）
    share_cap_zone = evaluate_zone("share_cap", share_cap, params)
    d0_close_zone = evaluate_zone("d0_close", d0_close, params)
    mkt_cap_zone = evaluate_zone("mkt_cap", mkt_cap, params)

    return {
        "share_cap_value": share_cap,
        "mkt_cap_value": mkt_cap,
        "share_cap_zone": share_cap_zone,
        "d0_close_zone": d0_close_zone,
        "mkt_cap_zone": mkt_cap_zone
    }
