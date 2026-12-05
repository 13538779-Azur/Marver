# -*- coding: utf-8 -*-
"""schema_operator.py —— 节点（operators/）契约的规则层

role: 节点（operators/）契约的规则层：一文件一算子、入口 _run、契约挂 CONTRACT
not_do: 不判 calculators（在 schema_calculator）、不做 IO、不读文件、不执行算子
surface: check(rel, pairs, func_names, decorators, imports)；check_pairing；check_contract；NODE_REQUIRED
debt: 与 schema_calculator 两套规则并行，底层字符串/列表校验各写一份

只判定，不做 IO。与 schema_calculator 的分工：
  operator   一文件一算子，契约挂模块级 CONTRACT，入口恒为 _run，slot = 文件名
  calculator 一文件多函数，契约挂函数，slot 必须为空
两套规则不互相借用；共用的只有最底层的字符串/列表校验。

节点规则
  1 路径 operators/<group>/<file>.py，各段小写
  2 一文件恰好一份 CONTRACT，入口必须叫 _run
  3 其余顶层函数一律 _ 前缀
  4 slot 必须等于文件名
  5 必填 params/emit/depend_on/reads（reads 可写 []）
  6 params 一律 {type,default,desc}，裸值判 fail；params_aux 的 object 必带 default
  7 emit 非空；emit_aux/depend_on/calls 无重复
  8 禁装饰器、禁 import 装配器
"""
from __future__ import annotations

from infra.contracts.schema.schema_calculator import (
    check_path, _str_list, _check_reads, _param_domain,
    check_decorators, check_imports,
    REQUIRED_KEYS, WARN_KEYS, OPTIONAL_KEYS, LEGACY_KEYS,
)

NODE_TYPE = "operators"
NODE_REQUIRED = ("reads",)          # 节点必填，可写 []


def check_pairing(pairs, func_names) -> list[str]:
    p: list[str] = []
    if len(pairs) != 1:
        p.append(f"节点形态要求 1 份契约（现有 {len(pairs)} 个）")
    elif pairs[0][0] != "_run":
        p.append(f"节点入口必须叫 _run（现有 {pairs[0][0]}）")
    for func in sorted(set(func_names) - {"_run"}):
        if not func.startswith("_"):
            p.append(f"节点文件只允许 _run 对外，辅助函数请以 _ 开头：{func}")
    return p


def check_contract(func: str, contract, rel: str) -> list[str]:
    if not isinstance(contract, dict):
        return [f"{func}: 契约不是 dict"]

    p: list[str] = []
    allowed = set(REQUIRED_KEYS) | set(OPTIONAL_KEYS) | set(LEGACY_KEYS) | set(WARN_KEYS)
    for k in sorted(set(contract) - allowed):
        p.append(f"{func}: 越界字段 {k}")
    need = set(REQUIRED_KEYS) | set(NODE_REQUIRED)
    for k in sorted(need - set(contract)):
        p.append(f"{func}: 缺字段 {k}")
    if p:
        return p

    stem = rel.rsplit("/", 1)[-1][:-3]
    if contract.get("slot") != stem:
        p.append(f"{func}: slot 必须等于文件名 {stem}（现有 {contract.get('slot')!r}）")

    dn = contract.get("display_name")
    if dn is None:
        p.append(f"⚠ {func}: 建议填写 display_name（只影响 naming 与面板显示）")
    elif not isinstance(dn, str) or not dn.strip():
        p.append(f"{func}: display_name 必须是非空字符串")

    p += _param_domain(func, "params", contract["params"], strict=True)
    if contract.get("params_aux") is not None:
        p += _param_domain(func, "params_aux", contract["params_aux"], strict=True)

    p += _check_reads(func, contract["reads"])

    emit = contract["emit"]
    p += _str_list(func, "emit", emit)
    if isinstance(emit, list) and not emit:
        p.append(f"{func}: emit 不能为空（工具也要给产出值起名）")
    for key in ("emit_aux", "depend_on", "calls"):
        if key in contract:
            p += _str_list(func, key, contract[key])
    return p


def check(rel: str, pairs, func_names, decorators=(), imports=()) -> list[str]:
    problems = check_path(rel)
    if problems:
        return problems
    problems += [f"{rel}: {m}" for m in check_pairing(pairs, func_names)]
    for func, c in pairs:
        problems += check_contract(func, c, rel)
    problems += check_decorators(decorators)
    problems += check_imports(imports)
    return problems
