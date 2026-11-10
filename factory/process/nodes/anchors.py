# Factory/nodes/anchors.py
import pandas as pd
from infra.contracts.registry import register_calc
from factory.process.nodes.calculators.base_calculators import calc_cum_return as pure_calc_cum_return
from infra.support.time_utils import format_date_to_str

def _safe_int(val, default):
    try:
        if val is None or val == "": return default
        return int(val)
    except (ValueError, TypeError):
        return default


@register_calc(
    name="find_d0",
    display_name="寻找D0锚点",
    category="锚点计算",
    inputs=["df"],
    outputs=["d0_idx", "d0_date", "d0_close", "d0_ma60", "has_d0"]
)
def node_find_d0(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {"has_d0": False}

    df = df.copy()
    end_pos = len(df) - 1

    # 从 params 读取天数，兜底 60 和 120
    seg1_days = _safe_int(params.get("seg1_days"), 60)
    seg2_days = _safe_int(params.get("seg2_days"), 120)

    # 区间1：近 seg1_days 天
    seg1 = df.iloc[max(0, end_pos - (seg1_days - 1)): end_pos + 1]
    idx1 = seg1['low'].idxmin()
    val1 = float(df.loc[idx1, 'low'])

    # 区间2：再往前 seg2_days 天
    seg2 = df.iloc[max(0, end_pos - (seg1_days + seg2_days - 1)): end_pos - (seg1_days - 1)]
    if seg2.empty:
        return {"has_d0": False}
    idx2 = seg2['low'].idxmin()
    val2 = float(df.loc[idx2, 'low'])

    # 取更低者
    final_idx = idx2 if val2 <= val1 else idx1

    return {
        "d0_idx": final_idx,
        "d0_date": format_date_to_str(df.loc[final_idx, 'date']),
        "d0_close": float(df.loc[final_idx, 'close']),
        "d0_ma60": float(df.loc[final_idx, 'ma60']) if 'ma60' in df.columns and not pd.isna(df.loc[final_idx, 'ma60']) else None,
        "has_d0": True
    }

@register_calc(
    name="find_d1",
    display_name="寻找D1拐点",
    category="锚点计算",
    inputs=["df", "d0_idx"],
    outputs=["d1_idx", "d1_date", "d1_ma60", "d1_d0_days", "main_class", "d0_d1_gain", "has_d1"]
)
def node_find_d1(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    
    # 从 params 读取回溯天数，默认 60
    lookback_days = _safe_int(params.get("lookback_days"), 60)

    if df is None or df.empty or d0_idx is None or d0_idx < lookback_days:
        return {"has_d1": False}

    df = df.copy()
    A_val_raw = df.loc[d0_idx - lookback_days, 'ma60']
    C_val_raw = df.loc[d0_idx, 'ma60']
    
    if pd.isna(A_val_raw) or pd.isna(C_val_raw):
        return {"has_d1": False, "main_class": "unknown"}
        
    A_val = float(A_val_raw)
    C_val = float(C_val_raw)
    interval = df.iloc[d0_idx - (lookback_days - 1) : d0_idx]
    
    if interval.empty:
        return {"has_d1": False}
        
    d1_idx = None
    main_class = ""
    
    if A_val > C_val:
        main_class = "V_reversal"
        max_b_val = float(interval['ma60'].max())
        if max_b_val > A_val:
            d1_idx = interval['ma60'].idxmax()
        else:
            curr_idx = d0_idx - lookback_days
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'ma60'])
                prev_val = float(df.loc[curr_idx - 1, 'ma60'])
                if prev_val <= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1
    else:
        main_class = "Up_trend"
        min_b_val = float(interval['ma60'].min())
        if min_b_val < A_val:
            d1_idx = interval['ma60'].idxmin()
        else:
            curr_idx = d0_idx - lookback_days
            while curr_idx > 0:
                curr_val = float(df.loc[curr_idx, 'ma60'])
                prev_val = float(df.loc[curr_idx - 1, 'ma60'])
                if prev_val >= curr_val:
                    d1_idx = curr_idx
                    break
                curr_idx -= 1

    if d1_idx is None:
        return {"has_d1": False, "main_class": main_class}

    d0_d1_gain = pure_calc_cum_return(df, d1_idx, d0_idx)

    return {
        "d1_idx": d1_idx,
        "d1_date": format_date_to_str(df.loc[d1_idx, 'date']),
        "d1_ma60": float(df.loc[d1_idx, 'ma60']),
        "d1_d0_days": int(d0_idx - d1_idx),
        "main_class": main_class,
        "d0_d1_gain": d0_d1_gain,
        "has_d1": True
    }

@register_calc(
    name="find_d5",
    display_name="寻找D5高点",
    category="锚点计算",
    inputs=["df", "d0_idx"],
    outputs=["d5_idx", "d5_date", "d5_close", "d0_d5_gain", "has_d5"]
)
def node_find_d5(context, params):
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    
    if df is None or df.empty:
        raise ValueError("❌ 没数据：df为空")
    if d0_idx is None:
        raise ValueError("❌ 流程错：d0_idx未就绪")

    # 从 params 读取最大前瞻天数，默认 120
    max_forward_days = _safe_int(params.get("max_forward_days"), 120)

    df = df.copy()
    df['close'] = pd.to_numeric(df['close'], errors='coerce')
    
    # 限制搜索范围，防止看穿太远的未来
    df_scope = df.iloc[d0_idx + 1 : d0_idx + 1 + max_forward_days]
    
    if df_scope.empty:
        return {"has_d5": False}

    d5_idx = df_scope['close'].idxmax()
    d0_d5_gain = pure_calc_cum_return(df, d0_idx, d5_idx)

    return {
        "d5_idx": d5_idx,
        "d5_date": format_date_to_str(df.loc[d5_idx, 'date']),
        "d5_close": float(df.loc[d5_idx, 'close']),
        "d0_d5_gain": d0_d5_gain,
        "has_d5": True
    }
    
@register_calc(
    name="calc_d0_d5_return",
    display_name="计算D0到D5收益",
    category="锚点计算",
    inputs=["df", "d0_idx", "d5_idx"],
    outputs=["cum_return"]
)
def node_calc_cum_return(context, params):
    """特征计算节点：计算累计收益"""
    df = context.get("df")
    d0_idx = context.get("d0_idx")
    d5_idx = context.get("d5_idx")
    
    if df is None or d0_idx is None or d5_idx is None:
        raise ValueError("❌ calc_cum_return 缺少输入: df, d0_idx 或 d5_idx")
        
    print(f"  [执行] calc_cum_return: 计算 {d0_idx} -> {d5_idx} 的收益...")
    
    # 调用底层纯函数
    ret = pure_calc_cum_return(df, d0_idx, d5_idx)
    
    return {"cum_return": ret}
