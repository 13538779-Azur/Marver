# -*- coding: utf-8 -*-
"""Task4 · T4 D0后分析 —— 策略定义 + 算法 + 判定"""


# ============================================================
# 定义
# ============================================================

SIGNAL_TYPES = ["A", "B", "D"]


# ============================================================
# 算法 · 信号
# ============================================================

def find_signal(df, d0x_idx, p):
    """从 D0x 次日起，逐日扫，返回最早命中。

    df 列：日期 / 收盘 / 换手率TR / TA3 / TA5
    d0x_idx：D0x 在 df 中的行索引

    判定：
      A：涨幅 > a_chg 且 a_ratio_lo < TR/TA5 < a_ratio_hi
      B：三日累积涨幅 > b_chg_3d 且 b_ratio_lo < TA3/TA5 < b_ratio_hi
         信号日 = 三日里的最后一天（当前 i）

    返回 dict：{type, date, gap, chg, ratio}
    """
    n = len(df)

    for i in range(d0x_idx + 1, n):
        close = df.iloc[i]["收盘"]
        prev  = df.iloc[i - 1]["收盘"] if i - 1 >= 0 else None

        tr  = df.iloc[i]["换手率TR"]
        ta3 = df.iloc[i]["TA3"]
        ta5 = df.iloc[i]["TA5"]

        # A：当日涨幅 + TR/TA5
        if close is not None and prev not in (None, 0):
            chg = (close / prev - 1) * 100
            if chg > p["a_chg"]:
                if tr is not None and ta5 not in (None, 0):
                    ratio = tr / ta5
                    if p["a_ratio_lo"] < ratio < p["a_ratio_hi"]:
                        return {
                            "type":  "A",
                            "date":  df.iloc[i]["日期"],
                            "gap":   i - d0x_idx,
                            "chg":   round(chg, 2),
                            "ratio": round(ratio, 4),
                        }

        # B：三日累积涨幅 + TA3/TA5
        if i - 3 >= 0:
            base = df.iloc[i - 3]["收盘"]
            if close is not None and base not in (None, 0):
                chg_3d = (close / base - 1) * 100
                if chg_3d > p["b_chg_3d"]:
                    if ta3 is not None and ta5 not in (None, 0):
                        ratio = ta3 / ta5
                        if p["b_ratio_lo"] < ratio < p["b_ratio_hi"]:
                            return {
                                "type":  "B",
                                "date":  df.iloc[i]["日期"],
                                "gap":   i - d0x_idx,
                                "chg":   round(chg_3d, 2),
                                "ratio": round(ratio, 4),
                            }

    return {"type": "D", "date": None, "gap": None, "chg": None, "ratio": None}