# -*- coding: utf-8 -*-
"""通用挑选模块

调用方传入记录列表 + 白名单，本模块只做内存过滤，不查库。
"""


def pick_pass(records, label_key, pass_labels):
    """按白名单过滤记录。

    records     : 记录列表（dict）
    label_key   : 用于判断的字段名，如 "label" 或 "Eva_t02"
    pass_labels : 白名单列表；None 或空 → 全部通过

    返回：过滤后的列表
    """
    if records is None:
        return []
    if not pass_labels:
        return list(records)
    return [r for r in records if r.get(label_key) in pass_labels]
