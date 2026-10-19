# -*- coding: utf-8 -*-
"""特征编码公共函数，方案B：10分一档，100归入最后一档"""

def score_to_code(score: float) -> int:
    """
    分段规则：
    0 ~ 10    → 0
    10 ~ 20   → 1
    20 ~ 30   → 2
    ...
    80 ~ 90   → 8
    90 ~ 100  → 9（包含100）
    """
    if score < 10:
        return 0
    elif 10 <= score < 20:
        return 1
    elif 20 <= score < 30:
        return 2
    elif 30 <= score < 40:
        return 3
    elif 40 <= score < 50:
        return 4
    elif 50 <= score < 60:
        return 5
    elif 60 <= score < 70:
        return 6
    elif 70 <= score < 80:
        return 7
    elif 80 <= score < 90:
        return 8
    elif 90 <= score <= 100:
        return 9
    else:
        raise ValueError(f"score {score} 超出0~100范围")
