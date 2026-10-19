# -*- coding: utf-8 -*-
"""Task2 · T2 形态分类 —— 参数声明 + 默认值

规则：
  实际值从 params 表读（按 profile=T2）
  库里没有 → 用本文件的默认值
"""

PARAMS = {
    # ── D0x 扫描区间 ──
    "d0x_win_lo": {"value": "2026-06-29", "dtype": "date",
                   "desc": "D0x 扫描区间下限"},
    "d0x_win_hi": {"value": "2026-09-30", "dtype": "date",
                   "desc": "D0x 扫描区间上限"},

    # ── 特征 A ──
    "n_back": {"value": 60, "dtype": "int",
               "desc": "Di 最低 < 前 N 日最低"},

    # ── 分档阈值（n = D0x - D1 + 1，含起止）──
    "n_U": {"value": 150, "dtype": "int", "desc": "X 档下限"},
    "n_A": {"value": 120, "dtype": "int", "desc": "A 档下限"},
    "n_B": {"value": 90,  "dtype": "int", "desc": "B 档下限"},
    "n_C": {"value": 60,  "dtype": "int", "desc": "C 档下限"},
    "n_D": {"value": 30,  "dtype": "int", "desc": "D 档下限"},

    # ── 控制面板：进入下一轮的标签 ──
    "pass_labels": {"value": ["X", "A", "B", "C", "D"], "dtype": "list",
                    "desc": "进入下一轮的标签（复选框）"},

    # ── A1 二级阈值（仅 compare 分组用，默认不读取）──
    "a1_split_enabled": {"value": False, "dtype": "bool",
                         "desc": "是否启用 A1 二级拆分"},
    "a1_threshold":     {"value": 3, "dtype": "int",
                         "desc": "A1 次数阈值（≥ 归入高组）"},
}


def get_params(profile=None):
    """读参数：库优先，缺的用默认值。"""
    defaults = {k: v["value"] for k, v in PARAMS.items()}
    if not profile:
        return defaults

    try:
        from infrastructure.core.loader import load_params
        db = load_params(profile)
        if db:
            defaults.update(db)
    except Exception:
        pass

    return defaults