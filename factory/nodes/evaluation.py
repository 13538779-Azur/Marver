# Factory/nodes/evaluation.py
from Factory.contracts.registry import register_node
from Factory.nodes.calculators.evaluators import standard_evaluation
from Infra.core import db

@register_node("eval_basic")
def node_eval_basic(context, params):
    """宏节点：基本面评估 (读取股本、算市值、做标准评估)"""
    d0_close = context.get("d0_close")
    # code 的获取：优先从 context 拿，拿不到再从 params 拿
    code = context.get("code") or params.get("code")
    
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    # 内部直接读表获取股本（注意替换为你真实的表名和列名）
    res = db.query(f"SELECT 流通股本 FROM User_base WHERE 代码 = '{code}' LIMIT 1")
    if not res:
        raise ValueError(f"❌ User_base 中找不到 {code}")
    share_cap = float(res[0]['流通股本'])

    # 专用算子：算市值
    mkt_cap = round(share_cap * d0_close, 2)

    # 3次标准评估
    share_cap_zone = standard_evaluation("share_cap", share_cap, params)
    d0_close_zone = standard_evaluation("d0_close", d0_close, params)
    mkt_cap_zone = standard_evaluation("mkt_cap", mkt_cap, params)

    # 纯净输出
    return {
        "share_cap_value": share_cap,
        "mkt_cap_value": mkt_cap,
        "share_cap_zone": share_cap_zone,
        "d0_close_zone": d0_close_zone,
        "mkt_cap_zone": mkt_cap_zone
    }