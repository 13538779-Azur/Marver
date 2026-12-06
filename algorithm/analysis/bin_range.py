# -*- coding: utf-8 -*-
"""bin_range.py —— 把连续值按 bin_size 切成一个档区间

role: 把连续值按 bin_size 切成档区间，出 bin_start / bin_end
not_do: 不取数、不判阈值、不产出文案
surface: _bin_range(value, bin_size) -> {"bin_start": int, "bin_end": int}
debt: 未见（21 行纯函数，无 IO、无外部依赖）
"""


def _bin_range(value, bin_size):
    bin_start = (value // bin_size) * bin_size
    return {"bin_start": int(bin_start), "bin_end": int(bin_start + bin_size)}


_bin_range.__contract__ = {
    "display_name": "分档区间",
    "slot": "",
    "params": {},
    "emit": ["bin_start", "bin_end"],
    "depend_on": [],
    "rules": [
        "bin_start = floor(value / bin_size) * bin_size",
        "bin_end = bin_start + bin_size",
        "纯计算，不取数、不判方向",
    ],
}
