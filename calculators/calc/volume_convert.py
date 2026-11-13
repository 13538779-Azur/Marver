# -*- coding: utf-8 -*-
"""volume_convert.py —— 5日均量比(ma) 与 单日环比(dod) 互算

假设前 4 天量均匀为 1，第 5 天量为 x：
  ma  = 5x / (4 + x)
  dod = x
所以：
  ma  = 5·dod / (4 + dod)
  dod = 4·ma  / (5 - ma)
"""


def _dod_to_ma(dod: float) -> float | None:
    """单日环比 → 5日均量比。dod <= 0 时无意义，返回 None。"""
    if dod is None or dod <= 0:
        return None
    return round(5 * dod / (4 + dod), 4)


def _ma_to_dod(ma: float) -> float | None:
    """5日均量比 → 单日环比。ma >= 5 时分母 <= 0，返回 None。"""
    if ma is None or ma <= 0 or ma >= 5:
        return None
    return round(4 * ma / (5 - ma), 4)


def _convert_volume_params(params: dict, changed: str) -> dict:
    """按 changed 方向同步另一套。

    params: {"ma_extreme_expand": 3.0, "dod_extreme_expand": 2.0, ...}
    changed: "ma" 或 "dod"
    返回：更新后的 params（新 dict，不修改入参）
    """
    out = dict(params)
    if changed == "ma":
        for k, v in params.items():
            if not k.startswith("ma_"):
                continue
            dod_key = "dod_" + k[3:]
            new_v = ma_to_dod(v)
            if new_v is not None:
                out[dod_key] = new_v
    elif changed == "dod":
        for k, v in params.items():
            if not k.startswith("dod_"):
                continue
            ma_key = "ma_" + k[4:]
            new_v = dod_to_ma(v)
            if new_v is not None:
                out[ma_key] = new_v
    return out