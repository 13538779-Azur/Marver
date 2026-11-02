# -*- coding: utf-8 -*-
from Factory.common.registry import register_operator, register_outputs

def get_zone(val, min_core, min_edge, max_core, max_edge):
    """底层判断：比较数值和阈值区间（带防呆，防止参数为None报错）"""
    if val is None: return "adversarial"
    # 如果阈值没传，说明不限制
    if (min_edge is not None and val < min_edge) or (max_edge is not None and val > max_edge):
        return "adversarial"
    if (min_core is not None and val < min_core) or (max_core is not None and val > max_core):
        return "edge"
    return "main"

@register_operator("calc_basic_metrics")
@register_outputs(["share_cap_value", "mkt_cap_value"])
def calc_basic_metrics(context: dict, params: dict) -> dict:
    """纯算：读2个数（股本、收盘），算1个市值"""
    share_cap = context.get("share_cap", 0.0)
    d0x_close = context.get("d0x_close", 0.0)
    
    # 算1次：市值
    mkt_cap_value = round(share_cap * d0x_close, 2)
    
    return {
        "features": {
            "share_cap_value": round(share_cap, 2),
            "mkt_cap_value": mkt_cap_value
        }
    }

@register_operator("verify_basic_zones")
@register_outputs(["share_cap_zone", "d0x_close_zone", "mkt_cap_zone"])
def verify_basic_zones(context: dict, params: dict) -> dict:
    """评价：对3个数（股本、收盘、市值）做3个评估"""
    feats = context.get("features", {})
    share_cap_val = feats.get("share_cap_value")
    mkt_cap_val = feats.get("mkt_cap_value")
    d0x_close = context.get("d0x_close")
    
    # 评估1：股本
    sc_zone = get_zone(share_cap_val, 
                       params.get("share_cap_min_core_H"), params.get("share_cap_min_edge_H"),
                       params.get("share_cap_max_core_H"), params.get("share_cap_max_edge_H"))
                       
    # 评估2：收盘价 (如果没有配置收盘价阈值，暂用固定或空跑，你可以补充对应参数)
    close_zone = get_zone(d0x_close, 
                          params.get("close_min_core_H", 0), params.get("close_min_edge_H", 0),
                          params.get("close_max_core_H", 9999), params.get("close_max_edge_H", 9999))
                          
    # 评估3：市值
    mc_zone = get_zone(mkt_cap_val, 
                       params.get("mkt_cap_min_core_H"), params.get("mkt_cap_min_edge_H"),
                       params.get("mkt_cap_max_core_H"), params.get("mkt_cap_max_edge_H"))
                       
    return {
        "features": {
            "share_cap_zone": sc_zone,
            "d0x_close_zone": close_zone,
            "mkt_cap_zone": mc_zone
        }
    }
