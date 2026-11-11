# -*- coding: utf-8 -*-
"""
infra/support/indicators.py —— 底层基础指标算子库
职责：纯数学计算（公式 + round + 组内 shift + 一字板置0）。
不做：数据补齐（调用方）、格式转换/写库（convert 文件）、异常兜底。
前提：df 已按 (代码,日期) 排序、源列齐备；缺源列直接 KeyError。
"""

import pandas as pd
import numpy as np
from infra.contracts.registry import register_calc


# ============ 当日家族：TR / TP / daily_return / amplitude ============

def calc_daily_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 4 列：换手率TR、TP、daily_return、amplitude。
    daily_return/amplitude 依赖昨收（组内 shift(1)），
    批首行昨收缺口由调用方（patch）算前回填。"""
    missing = {'code', 'volume', 'float_share', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_daily_indicators 缺少源列: {missing}')

    # 换手率 TR（volume=股，float_share=手，结果即百分数）
    if overwrite or 'turnover_ratio' not in df.columns:
        df['turnover_ratio'] = (df['volume'] / df['float_share'].replace(0, np.nan)).round(3)

    # TP 典型价格（不依赖昨收，round 4）
    if overwrite or 'typical_price' not in df.columns:
        df['typical_price'] = ((df['high'] + df['low'] + df['close']) / 3).round(4)

    # 昨收 = 组内 shift(1)
    prev_close = df.groupby('code', sort=False)['close'].shift(1)

    if overwrite or 'daily_return' not in df.columns:
        df['daily_return'] = ((df['close'] / prev_close - 1) * 100).round(2)

    if overwrite or 'amplitude' not in df.columns:
        df['amplitude'] = ((df['high'] - df['low']) / prev_close * 100).round(2)

    return df


# ============ 均值家族：MA / VA / TA（滚动均值） ============

def calc_ta3_ta5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 TA3/TA5 —— 换手率TR 的 3/5 日滚动均值，round(3)。"""
    missing = {'code', 'turnover_ratio'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_ta3_ta5 缺少源列: {missing}')
    for n, col in [(3, 'turnover_ma3'), (5, 'turnover_ma5')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['turnover_ratio']
                       .transform(lambda x, n=n: x.rolling(n, min_periods=1).mean())
                       .round(3))
    return df


def calc_mean_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加滚动均值家族：MA(5/10/20/40/60)、三日/五日换手率、TA3/TA5。
    依赖 换手率TR 列——须先跑 calc_daily_indicators。"""
    missing = {'code', 'close',  'turnover_ratio'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_mean_indicators 缺少源列: {missing}')

    for n in [5, 10, 20, 40, 60]:
        col = f'MA{n}'
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['close']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(4))

    for n, col in [(3, '三日换手率'), (5, '五日换手率')]:
        if overwrite or col not in df.columns:
            df[col] = (df.groupby('code')['turnover_ratio']
                       .transform(lambda x: x.rolling(n, min_periods=1).mean()).round(3))

    return calc_ta3_ta5(df, overwrite)


# ============ K线形态家族：7 列 ============

def calc_kline_indicators(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加 7 个 K 线形态指标（全 round(2)）：
    gap、upper_shadow、upper_shadow_ratio、lower_shadow、lower_shadow_ratio、
    body_change、body_change_ratio。
    依赖昨收（组内 shift(1)）；批首行昨收缺口由调用方（patch）算前回填。
    一字板（最高=最低）：三个 *_ratio 置 0（客观事实）。"""
    missing = {'code', 'open', 'high', 'low', 'close'} - set(df.columns)
    if missing:
        raise KeyError(f'calc_kline_indicators 缺少源列: {missing}')

    prev_close = df.groupby('code', sort=False)['close'].shift(1)

    rng = df['high'] - df['low']
    board = rng == 0                      # 一字板
    safe_rng = rng.mask(board)            # 仅防除0

    upper = df['high'] - np.maximum(df['open'], df['close'])
    lower = np.minimum(df['open'], df['close']) - df['low']
    body = df['close'] - df['open']

    calcs = {
        'gap':                (df['open'] / prev_close - 1) * 100,
        'upper_shadow':       upper / prev_close * 100,
        'upper_shadow_ratio': upper / safe_rng * 100,
        'lower_shadow':       lower / prev_close * 100,
        'lower_shadow_ratio': lower / safe_rng * 100,
        'body_change':        body / prev_close * 100,
        'body_change_ratio':  body.abs() / safe_rng * 100,
    }
    ratio_cols = {'upper_shadow_ratio', 'lower_shadow_ratio', 'body_change_ratio'}

    for col, s in calcs.items():
        if overwrite or col not in df.columns:
            v = s.round(2)
            if col in ratio_cols:
                v = v.mask(board, 0.0)
            df[col] = v
    return df

def calc_ohlc_pct(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """计算最高、最低相对于前一日收盘的涨跌幅(%)"""
    if not overwrite and 'high_pct' in df.columns:
        return df
        
    prev_close = df.groupby('code', sort=False)['close'].shift(1)
    safe_prev = prev_close.replace(0, pd.NA)
    
    df['high_pct'] = ((df['high'] / safe_prev - 1) * 100).round(2)
    df['low_pct']  = ((df['low'] / safe_prev - 1) * 100).round(2)
    
    return df


def calc_turnover_daily(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率日比较：TR_di / TR_di-1"""
    if 'turnover_ratio' not in df.columns:
        raise KeyError('缺少换手率列')
    if overwrite or 'turnover_daily' not in df.columns:
        df['turnover_daily'] = (df.groupby('code')['turnover_ratio']
                                .transform(lambda x: x / x.shift(1)).round(4))
    return df

def calc_turnover_ma5(df: pd.DataFrame, overwrite: bool = False) -> pd.DataFrame:
    """追加换手率均值比较：TR_di / TR_TA5"""
    col = 'turnover_ratio' if 'turnover_ratio' in df.columns else 'turnover_ratio'
    ma_col = 'turnover_ma5' if 'turnover_ma5' in df.columns else 'turnover_ma5'
    if overwrite or 'turnover_ma5_ratio' not in df.columns:
        df['turnover_ma5_ratio'] = (df[col] / df[ma_col]).round(4)
    return df


# ============================================================
# DAG 适配层：将纯 df 数学算子包装为 (context, params) -> dict
# 注意：sync_data 模块仍直接调用上面的纯函数，不受影响
# ============================================================

@register_calc(
    name="dag_calc_daily_indicators",
    display_name="DAG-日常基础指标",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["turnover_ratio", "typical_price", "daily_return", "amplitude"]
)
def dag_calc_daily_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_daily_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_mean_indicators",
    display_name="DAG-均值指标",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["MA5", "MA10", "MA20", "MA40", "MA60", "turnover_ma3", "turnover_ma5"]
)
def dag_calc_mean_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_mean_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_kline_indicators",
    display_name="DAG-K线形态指标",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["gap", "upper_shadow", "upper_shadow_ratio", "lower_shadow", "lower_shadow_ratio", "body_change", "body_change_ratio"]
)
def dag_calc_kline_indicators(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_kline_indicators(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_ohlc_pct",
    display_name="DAG-四价涨跌幅",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["high_pct", "low_pct"]
)
def dag_calc_ohlc_pct(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_ohlc_pct(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_turnover_daily",
    display_name="DAG-换手率日比较",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["turnover_daily"]
)
def dag_calc_turnover_daily(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_turnover_daily(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_turnover_ma5",
    display_name="DAG-换手率均线比较",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["turnover_ma5_ratio"]
)
def dag_calc_turnover_ma5(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_turnover_ma5(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

@register_calc(
    name="dag_calc_ta3_ta5",
    display_name="DAG-换手率均值",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df"],
    outputs=["turnover_ma3", "turnover_ma5"]
)
def dag_calc_ta3_ta5(context, params):
    df = context.get("df")
    if df is None or df.empty:
        return {}
    df = calc_ta3_ta5(df, overwrite=params.get("overwrite", False))
    context["df"] = df
    return {"df": df}

