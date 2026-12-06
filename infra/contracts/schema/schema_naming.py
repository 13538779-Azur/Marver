# -*- coding: utf-8 -*-
"""naming.py —— 命名规则层（纯函数，不读盘、不判断业务）

role: 命名规则层：判断名字、路径、slot 是否合规（纯函数）
not_do: 不改名、不做别名映射（ALIASES 在 naming_map）、不读盘、不判业务
surface: NAME_RE / FUNC_RE / SLOT_RE；TYPES / KEY_SUFFIX / PARAM_SUFFIX / BANNED_SUFFIX
debt: 头注释仍写 naming.py；七条规则只活在注释里，没有可机读的规则项

规则来源：2026-12-04 定稿
  1 一切 snake_case；文件名即算子名
      calculators 多函数、各自绑契约；operators/analysis/pipeline 文件级契约
  2 文件名 `_` 前缀 = 不注册；函数名 `_` 前缀 = 实现体，照常注册
  3 主体在前、限定在后（d0_new_idx，不写 new_d0_idx）
  4 键名后缀白名单见 KEY_SUFFIX；指标名可用 INDICATOR_RE
  5 参数后缀见 PARAM_SUFFIX；BANNED_SUFFIX 里的旧口径一律不用
  6 slot = <域>.<算子模块名>
  7 可为空的值用缺失或 None，不用 0/"" 占位（不做机械校验）

本模块只回答“这个名字合不合规”，不改名、不映射。
旧名归一化交给 naming_map.ALIASES（存在时才用）。
"""
from __future__ import annotations

import re

# ── 词法 ────────────────────────────────────────────────
NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")          # 文件名 / 普通标识
FUNC_RE = re.compile(r"^_[a-z][a-z0-9_]*$")         # 函数名：_ 前缀 + snake
SLOT_RE = re.compile(r"^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$")

FILE_LEVEL_TYPES = ("operators", "analysis", "pipeline")   # 文件级契约
FUNC_LEVEL_TYPES = ("calculators",)                        # 函数级契约
TYPES = ("calculators", "analysis", "operators", "pipeline", "labels")

# ── 后缀白名单 ──────────────────────────────────────────
KEY_SUFFIX = (
    "_idx", "_date", "_ts",
    "_open", "_high", "_low", "_close",
    "_dist_end", "_count", "_stats", "_pct",
)

INDICATOR_RE = re.compile(r"^(ma\d+|vol\d*|rsi\d*|macd|kdj|boll|atr)$")

PARAM_SUFFIX = ("_days", "_pct", "_count")

# 已弃用的旧口径：出现即提示改名（不是语法错）
BANNED_SUFFIX = ("_window", "_ratio", "_dd", "_range")


# ── 旧名归一化 ──────────────────────────────────────────
def normalize(name: str) -> str:
    """有映射表就换成规范名，没有就原样返回"""
    try:
        from infra.contracts.naming_map import ALIASES
    except Exception:
        return name
    return ALIASES.get(name, name)


# ── 校验 ────────────────────────────────────────────────
def check_name(stem: str, func: str, type_: str) -> list[str]:
    """文件名与函数名"""
    p: list[str] = []

    if not NAME_RE.match(stem):
        p.append(f"文件名不合规（只允许 snake_case）：{stem}")

    if not FUNC_RE.match(func):
        p.append(f"函数名不合规（应 _ 前缀 + snake_case）：{func}")
    elif type_ in FILE_LEVEL_TYPES and func != f"_{stem}":
        p.append(f"文件级契约要求函数名 = _{stem}（现有 {func}）")

    if type_ not in TYPES:
        p.append(f"type 不在已知集合：{type_}")

    return p


def check_key(key: str) -> list[str]:
    """emit / emit_side 的键名"""
    k = normalize(key)
    if not NAME_RE.match(k):
        return [f"键名不合规（只允许 snake_case）：{key}"]

    suffix = "_" + k.rsplit("_", 1)[-1] if "_" in k else ""
    if suffix in KEY_SUFFIX:
        return []
    if suffix[1:] and INDICATOR_RE.match(suffix[1:]):
        return []
    return [f"键名后缀不在白名单：{key}（允许 {'/'.join(KEY_SUFFIX)} 或指标名）"]


def check_param(name: str) -> list[str]:
    """params 的键名"""
    k = normalize(name)
    if not NAME_RE.match(k):
        return [f"参数名不合规（只允许 snake_case）：{name}"]

    for bad in BANNED_SUFFIX:
        if k.endswith(bad):
            return [f"参数名用了弃用后缀 {bad}：{name}"]
    return []


def check_slot(slot: str, group: str | None = None, module: str | None = None) -> list[str]:
    """slot = <业务域>.<算子模块名>；允许空串（尚无参数配置的纯函数）

    域是业务分组（anchor / stages / …），不是算法 type。
    给了 group / module 时，再对一次“域=目录组、名=模块名”。
    """
    if slot == "":
        return []
    if not SLOT_RE.match(slot):
        return [f"slot 格式不合规（应为 <业务域>.<算子模块名>）：{slot}"]

    domain, name = slot.split(".", 1)
    p: list[str] = []
    if group and domain != group:
        p.append(f"slot 的域与目录组不一致：{slot}（目录组 {group}）")
    if module and name != module:
        p.append(f"slot 的算子名与模块名不一致：{slot}（模块 {module}）")
    return p


def check_contract(contract: dict) -> list[str]:
    """契约层一次体检：键名 / 参数名 / slot"""
    p: list[str] = []
    for it in list(contract.get("emit") or []) + list(contract.get("emit_side") or []):
        k = it.get("key") if isinstance(it, dict) else it
        if isinstance(k, str) and k:
            p += check_key(k)
    for k in (contract.get("params") or {}):
        p += check_param(k)
    slot = contract.get("slot")
    if isinstance(slot, str):
        p += check_slot(slot)
    return p


def check_contract_at(contract: dict, group: str | None, module: str) -> list[str]:
    """带上目录组与模块名，slot 才能对得上"""
    p = check_contract(contract)
    slot = contract.get("slot")
    if isinstance(slot, str) and slot:
        p += check_slot(slot, group=group, module=module)
        p = sorted(set(p))
    return p
