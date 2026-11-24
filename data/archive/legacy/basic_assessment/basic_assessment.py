# -*- coding: utf-8 -*-
"""basic_assessment.py —— 基本面综合评估"""
from calculators.evaluate.evaluate_zone_lib import _evaluate_zone as evaluate_zone
from infra.core import db

# @register_calc(
#     name="basic_assessment",
#     display_name="基本面综合评估",
#     category={"type": "function", "kind": "calculate", "group": "basic_assessment"},
#     inputs=["d0_close", "code"],
#     outputs=["share_cap", "mkt_cap", "share_cap_zone", "low_price_zone", "mkt_cap_zone"]
# )
def basic_assessment(context, params):
    d0_close = context.get("d0_close")
    code = context.get("code")
    if d0_close is None or code is None:
        raise ValueError("❌ 缺少输入：需要 d0_close 和 code")

    float_share = context.get("float_share")
    if float_share is None:
        res = db.query(f"SELECT float_share FROM 概要 WHERE pcode = '{code}' LIMIT 1")
        if not res or res[0]['float_share'] is None:
            raise ValueError(f"❌ 概要 中找不到 {code} 或 float_share 为空")
        float_share = res[0]['float_share']

    share_cap = round(float(float_share) / 1e6, 4)
    mkt_cap = round(share_cap * d0_close, 2)

    share_cap_zone = evaluate_zone(share_cap, params["share_cap"])
    low_price_zone = evaluate_zone(d0_close, params["low_price"])
    mkt_cap_zone = evaluate_zone(mkt_cap, params["mkt_cap"])

    return {
        "share_cap": share_cap,
        "mkt_cap": mkt_cap,
        "low_price": d0_close,
        "share_cap_zone": share_cap_zone,
        "low_price_zone": low_price_zone,
        "mkt_cap_zone": mkt_cap_zone,
    }
