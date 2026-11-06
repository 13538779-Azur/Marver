# -*- coding: utf-8 -*-
"""label_mapping.py —— 标签字段名映射的机器可读实现层。

分工：
  Label_Mapping.md / 命名总纲记录意图（人写、命名真相）；
  本文件是映射条目的注册表（机器可读）。

边界：
  - 映射只针对字段名：key → impl + display + 元信息
  - 阈值、档位、组合规则全在 params 表，不在此处
  - 中文只进 display，不进执行链路
  - impl 是字符串，启动时与 registry 做双向校验（待定规则）
"""

LABEL_MAP = {}


def register_label_map(
    key: str,
    impl: str,
    display: str,
    group: str = None,
    kind: str = None,
    dtype: str = None,
    unit: str = None,
    source: str = None,
    precision: int = None,
    desc: str = None,
):
    """注册一条标签字段映射。重复 key 报错。"""
    if key in LABEL_MAP:
        raise ValueError(f"❌ 标签映射冲突：{key} 已注册")
    LABEL_MAP[key] = {
        "impl": impl,
        "display": display,
        "group": group,
        "kind": kind,
        "dtype": dtype,
        "unit": unit,
        "source": source,
        "precision": precision,
        "desc": desc,
    }


def validate_label_map():
    """启动时校验：impl 是否在 registry 中存在。规则待定，先留空壳。"""
    pass
