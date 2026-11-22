# -*- coding: utf-8 -*-
"""volume_convert.py —— 5日均量比(ma) 与 单日环比(dod) 互算

假设前 4 天量均匀为 1，第 5 天量为 x：
  ma  = 5x / (4 + x)
  dod = x
所以：
  ma  = 5·dod / (4 + dod)
  dod = 4·ma  / (5 - ma)

搬迁说明：三个函数都是纯标量工具，不产数据列，emit 全为空；
原 `_convert_volume_params` 里调用不带下划线的名字（NameError），已修正为 _ma_to_dod / _dod_to_ma。
"""
from __future__ import annotations

def _dod_to_ma(dod: float) -> float | None:
    """单日环比 → 5日均量比。dod <= 0 时无意义，返回 None。"""
    if dod is None or dod <= 0:
        return None
    return round(5 * dod / (4 + dod), 4)

_dod_to_ma.__contract__ = {
    "display_name": "环比转均量比",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": [
        "ma"
    ],
    "depend_on": [],
    "rules": []
}


def _ma_to_dod(ma: float) -> float | None:
    """5日均量比 → 单日环比。ma >= 5 时分母 <= 0，返回 None。"""
    if ma is None or ma <= 0 or ma >= 5:
        return None
    return round(4 * ma / (5 - ma), 4)

_ma_to_dod.__contract__ = {
    "display_name": "均量比转环比",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": [
        "dod"
    ],
    "depend_on": [],
    "rules": []
}
