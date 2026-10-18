# -*- coding: utf-8 -*-
"""GainEvaluate 收益评估公共算法库

职责：找 D_start / D_end + 读收盘 + 算累计涨幅 + 评价
- 纯函数，不碰 DB
- 有就用，没有才算（兜底）
"""

import pandas as pd


# ============================================================
# 工具
# ============================================================

def _to_date(v):
    """转成 datetime.date。"""
    if v is None:
        return None
    if isinstance(v, str):
        if v in ("END", "latest"):
            return None
        return pd.to_datetime(v).date()
    if hasattr(v, "date") and not isinstance(v, __import__("datetime").date):
        return v.date()
    return v


def _cmp(val, edge, open_flag):
    """按开闭比较（下限方向）。"""
    if open_flag == "open":
        return val > edge
    return val >= edge


# ============================================================
# 找日
# ============================================================

def find_lowest_close_day(df, win_lo, win_hi):
    """在 [win_lo, win_hi] 内找最低收盘价日（并列取更早）。

    返回 (日期, 收盘价)；找不到 → (None, None)。
    """
    if df is None or len(df) == 0:
        return None, None

    d = df.copy()
    lo = _to_date(win_lo)
    hi = win_hi
    if hi in (None, "END", "latest"):
        hi_dt = d["日期"].max()
    else:
        hi_dt = _to_date(hi)

    m = (d["日期"] >= lo) & (d["日期"] <= hi_dt)
    sub = d[m]
    if len(sub) == 0:
        return None, None

    row = sub.sort_values(by=["收盘", "日期"],
                          ascending=[True, True]).iloc[0]
    return row["日期"], float(row["收盘"])


def find_highest_close_day(df, win_lo, win_hi, after_date):
    """在 [win_lo, win_hi] 且 > after_date 的行里，找最高收盘价日（并列取更早）。

    返回 (日期, 收盘价)；找不到 → (None, None)。
    """
    if df is None or len(df) == 0:
        return None, None

    d = df.copy()
    lo = _to_date(win_lo)
    hi = win_hi
    if hi in (None, "END", "latest"):
        hi_dt = d["日期"].max()
    else:
        hi_dt = _to_date(hi)

    m = (d["日期"] >= lo) & (d["日期"] <= hi_dt) & (d["日期"] > after_date)
    sub = d[m]
    if len(sub) == 0:
        return None, None

    row = sub.sort_values(by=["收盘", "日期"],
                          ascending=[False, True]).iloc[0]
    return row["日期"], float(row["收盘"])


# ============================================================
# 涨停特征编码
# ============================================================

def _n_to_char(n):
    """数值映射成一位字符。

    0     → '0'
    1~9   → '1'~'9'
    10~35 → 'a'~'z'（26 个）
    36~61 → 'A'~'Z'（26 个）
    >61   → 'Z'（兜底，不考虑）
    """
    if n == 0:
        return "0"
    if 1 <= n <= 9:
        return str(n)
    if 10 <= n <= 35:
        return chr(ord("a") + n - 10)
    if 36 <= n <= 61:
        return chr(ord("A") + n - 36)
    return "Z"


def _classify_feature_code(code):
    """按编码长度分类。

    1 位 → 1（无/少涨停）
    2 位 → 2（1 段连板 + A1）
    3 位 → 3（2 段连板）
    4+ 位 → 4（多段连板）
    """
    if code is None or code == "0":
        return 1
    L = len(code)
    if L == 1:
        return 1
    if L == 2:
        return 2
    if L == 3:
        return 3
    return 4


def _is_limit_up(close, high, prev_close):
    """涨停判定：收盘涨幅 > 9.8% 且 收盘 == 最高。"""
    if prev_close is None or prev_close == 0:
        return False
    if close != high:
        return False
    return (close / prev_close - 1) * 100 > 9.8


def build_limit_code(df, d_start, d_end):
    """构建涨停特征编码。

    区间：[d_start, d_end]，D_start 当天跳过（后续在 T04 修正）。

    规则：
      连续涨停段长度序列 → [An>1 的 n 值按时间顺序] + [A1 段数]

    例：序列 A1, A2, A5, A1, A3, A2
        编码 = "25322"

    无涨停 → "0"
    """
    if df is None or len(df) == 0 or d_start is None or d_end is None:
        return "0"

    d = df.reset_index(drop=True)
    m = (d["日期"] > d_start) & (d["日期"] <= d_end)
    idxs = d.index[m].tolist()
    if not idxs:
        return "0"

    first_idx = idxs[0]
    if first_idx == 0:
        return "0"

    seq = []
    for i in idxs:
        close = float(d.loc[i, "收盘"])
        high  = float(d.loc[i, "最高"])
        prev  = float(d.loc[i - 1, "收盘"])
        seq.append(_is_limit_up(close, high, prev))

    runs = []
    cur = 0
    for v in seq:
        if v:
            cur += 1
        else:
            if cur > 0:
                runs.append(cur)
            cur = 0
    if cur > 0:
        runs.append(cur)

    if not runs:
        return "0"

    big = [_n_to_char(n) for n in runs if n > 1]
    n_a1 = sum(1 for n in runs if n == 1)

    return "".join(big) + _n_to_char(n_a1)


# ============================================================
# GE 主算法
# ============================================================

def calc_ge(df, p, w_range_lo, w_range_hi,
            d_start=None, w_dstart_lo=None, w_dstart_hi=None):
    """算 GE。

    df               列：日期 / 收盘
    p                eva_* 阈值
    w_range_lo/hi    计算范围
    d_start          起点日；None → 用 w_dstart 窗口找
    w_dstart_lo/hi   起点窗口（d_start 为 None 时用）

    返回 dict（不带后缀）：
      D_start / D_end
      close_D_start / close_D_end
      Cum / GE / i / Cum_Dv
    """
    empty = {
        "D_start": None, "D_end": None,
        "close_D_start": None, "close_D_end": None,
        "Cum": None, "GE": None, "i": None, "Cum_Dv": None,
    }

    if df is None or len(df) == 0:
        return empty

    # ── D_start ──
    if d_start is None:
        d_start, close_d_start = find_lowest_close_day(df, w_dstart_lo, w_dstart_hi)
    else:
        m = df["日期"] == d_start
        close_d_start = float(df.loc[m, "收盘"].iloc[0]) if m.any() else None

    if d_start is None or close_d_start is None:
        return empty

    # ── D_end ──
    d_end, close_d_end = find_highest_close_day(
        df, w_range_lo, w_range_hi, d_start)
    if d_end is None or close_d_end is None:
        return {**empty, "D_start": d_start, "close_D_start": close_d_start}

    # ── i = n - 1 ──
    m = (df["日期"] >= d_start) & (df["日期"] <= d_end)
    n = int(m.sum())
    i = n - 1 if n > 0 else 0

    # ── Cum / GE / Cum_Dv / Cum_featurecode ──
    cum = round((close_d_end / close_d_start - 1) * 100, 2)
    cum_dv = round(cum / i, 4) if i > 0 else None
    fc = build_limit_code(df, d_start, d_end) if "最高" in df.columns else "0"

    return {
        "D_start":            d_start,
        "D_end":              d_end,
        "close_D_start":      close_d_start,
        "close_D_end":        close_d_end,
        "Cum":                cum,
        "GE":                 classify_eva(cum, p),
        "i":                  i,
        "Cum_Dv":             cum_dv,
        "Cum_featurecode":    fc,
        "Cum_feature_class":  _classify_feature_code(fc),
    }


def classify_eva(cum, p):
    """累计涨幅评价（S/A/B/C/D）。"""
    if cum is None:
        return None
    if _cmp(cum, p["eva_S"], p.get("eva_S_open", "open")):
        return "S"
    if _cmp(cum, p["eva_A"], p.get("eva_A_open", "open")):
        return "A"
    if _cmp(cum, p["eva_B"], p.get("eva_B_open", "open")):
        return "B"
    if _cmp(cum, p["eva_C"], p.get("eva_C_open", "open")):
        return "C"
    return "D"