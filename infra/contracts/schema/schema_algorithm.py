# -*- coding: utf-8 -*-
"""schema_algorithm.py —— 算法契约的规则层（唯一立法处）

只判定，不做 IO：不读文件、不写盘、不 import 装配器、不执行算法。
输入是 registry 交来的事实（相对路径 + json 契约 + 顶层函数名清单），
输出是问题清单：空列表 = 合法，非空 = 进 problems、不进树。

规则清单
  1 路径：algorithm/<type>/<group>/<file>.py，type ∈ TYPES，各段小写命名
  2 署名：json 键集合 == 该文件全部顶层函数名集合（函数名可带下划线；悬空、未署名都报）
  3 字段：只能八个键，多一个越界，少一个缺失
  4 取值：status/guard 枚举、slot 正则或空串、emit/depend_on 字符串列表且不重复
"""
from __future__ import annotations

import re

TYPES = ("calculators", "operators", "labels")

CONTRACT_KEYS = ("display_name", "slot", "status", "guard", "params", "emit", "depend_on", "rules")

STATUS = ("draft", "modified", "active", "retired")
GUARD = ("raise", "empty", "both")

SLOT_RE = re.compile(r"^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$")
NAME_RE = re.compile(r"^[a-z][a-z0-9_]*$")


# ── 1 路径 ─────────────────────────────────────────────
def check_path(rel: str) -> list[str]:
    """rel 相对 algorithm/，例：operators/anchors/find_d0.py"""
    parts = rel.split("/")
    p: list[str] = []
    if not rel.endswith(".py"):
        p.append(f"{rel}: 不是 .py")
    if len(parts) < 2 or len(parts) > 3:
        p.append(f"{rel}: 层级不合法（应为 <type>/<group>/<file>.py 或 <type>/<file>.py）")
        return p
    if parts[0] not in TYPES:
        p.append(f"{rel}: type 不合法（{parts[0]}，只能 {'/'.join(TYPES)}）")
    for seg in parts[1:]:
        stem = seg[:-3] if seg.endswith(".py") else seg
        if not NAME_RE.match(stem):
            p.append(f"{rel}: 命名不合法（只允许小写字母/数字/下划线）：{seg}")
    return p


# ── 2 署名 ─────────────────────────────────────────────
def check_keys(contract_obj, func_names) -> list[str]:
    """json 键集合 必须等于 该文件全部顶层函数名集合

    过滤只对文件名（_ 开头不注册），函数名带下划线照样署名。
    """
    if not isinstance(contract_obj, dict):
        return ["__contract__ 不是纯字面量 dict"]
    declared = set(contract_obj)
    actual = set(func_names)
    p: list[str] = []
    for k in sorted(declared - actual):
        p.append(f"悬空署名：json 有键 {k}，文件里没有这个函数")
    for k in sorted(actual - declared):
        p.append(f"未署名：函数 {k} 在 json 里没有键")
    return p


# ── 3/4 字段与取值 ───────────────────────────────────────
def _str_list(func: str, key: str, value) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(x, str) and x for x in value):
        return [f"{func}: {key} 必须是字符串列表"]
    if len(set(value)) != len(value):
        return [f"{func}: {key} 有重复字段"]
    return []


def check_contract(func: str, contract) -> list[str]:
    if not isinstance(contract, dict):
        return [f"{func}: 契约不是 dict"]

    p: list[str] = []
    extra = set(contract) - set(CONTRACT_KEYS)
    missing = set(CONTRACT_KEYS) - set(contract)
    for k in sorted(extra):
        p.append(f"{func}: 越界字段 {k}")
    for k in sorted(missing):
        p.append(f"{func}: 缺字段 {k}")
    if p:
        return p

    dn = contract["display_name"]
    if not isinstance(dn, str) or not dn.strip():
        p.append(f"{func}: display_name 必须是非空字符串")

    slot = contract["slot"]
    if not isinstance(slot, str):
        p.append(f"{func}: slot 必须是字符串（空串=纯函数）")
    elif slot and not SLOT_RE.match(slot):
        p.append(f"{func}: slot 格式不合法：{slot}")

    if contract["status"] not in STATUS:
        p.append(f"{func}: status 不合法：{contract['status']}")

    if contract["guard"] not in GUARD:
        p.append(f"{func}: guard 不合法：{contract['guard']}")

    if not isinstance(contract["params"], dict):
        p.append(f"{func}: params 必须是 dict")

    # emit 写全（允许空列表：utils 与单调用方实现细节）；depend_on 只写关键依赖（可空）
    p += _str_list(func, "emit", contract["emit"])
    p += _str_list(func, "depend_on", contract["depend_on"])

    if not isinstance(contract["rules"], list):
        p.append(f"{func}: rules 必须是 list")

    return p


# ── 唯一入口 ────────────────────────────────────────────
def check(rel: str, contract_obj, func_names) -> list[str]:
    """registry 只需调这一个。返回问题清单，空则合法。"""
    problems = check_path(rel)
    if problems:
        return problems
    problems += check_keys(contract_obj, func_names)
    if isinstance(contract_obj, dict):
        for func, c in contract_obj.items():
            problems += check_contract(func, c)
    return problems
