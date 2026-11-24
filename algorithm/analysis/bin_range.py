# -*- coding: utf-8 -*-
"""bin_range.py —— 把连续值按 bin_size 切成一个档区间"""


def _bin_range(value, bin_size):
    bin_start = (value // bin_size) * bin_size
    return {"bin_start": int(bin_start), "bin_end": int(bin_start + bin_size)}


_bin_range.__contract__ = {
    "display_name": "分档区间",
    "slot": "",
    "status": "draft",
    "guard": "empty",
    "params": {},
    "emit": ["bin_start", "bin_end"],
    "depend_on": [],
    "rules": [
        "bin_start = floor(value / bin_size) * bin_size",
        "bin_end = bin_start + bin_size",
        "纯计算，不取数、不判方向",
    ],
}
