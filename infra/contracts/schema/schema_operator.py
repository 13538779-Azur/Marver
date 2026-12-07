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
  5 主干 7 键必填：display_name/slot/run_mode/reads/depend_on/params/emit
  6 可选块 3 键：calls/params_aux/emit_aux，有则写、无则整块不写
  7 params 一律 {type,default,desc}，裸值判 fail；缺值由调用方报错，不在此判
  8 run_mode 只取 prev_test/back_test/fore_cast/live_trade
  9 emit 非空；emit_aux/depend_on/calls 无重复
 10 禁装饰器、禁 import 装配器
"""
from __future__ import annotations

from infra.contracts.schema.schema_calculator import (
    check_path, _str_list, _check_reads, _param_domain,
    check_decorators, check_imports,
    REQUIRED_KEYS, WARN_KEYS, OPTIONAL_KEYS, LEGACY_KEYS,
)
from processing.run_mode import RunMode      # 运行模式唯一真值源

NODE_TYPE = "operators"
NODE_REQUIRED = (                    # 节点主干 8 键，缺一即报
    "display_name", "slot", "run_mode", "flow_verify",
    "reads", "depend_on", "params", "emit",
)
RUN_MODES = (RunMode.PREV_TEST, RunMode.BACK_TEST, RunMode.FORE_CAST, RunMode.LIVE_TRADE)
FLOW_VERIFY = ("main_pipeline", "aux_pipeline")   # 主流程 / 辅流程
EXPECTED_ORDER = NODE_REQUIRED + ("calls", "params_aux", "emit_aux")   # 主干预设的书写顺序


def _col_list(func: str, key: str, value, required: bool = False) -> list[str]:
    """产出列一律 {key, label}：key 是 context 列名，label 是中文名。"""
    p: list[str] = []
    if not isinstance(value, list):
        return [f"{func}: {key} 必须是列表"]
    if required and not value:
        p.append(f"{func}: {key} 不能为空（产出列要起中文名）")
    seen: set[str] = set()
    for i, it in enumerate(value):
        if not isinstance(it, dict):
            p.append(f"{func}: {key}[{i}] 必须是 {{key, label}}")
            continue
        k, lab = it.get("key"), it.get("label")
        if not isinstance(k, str) or not k:
            p.append(f"{func}: {key}[{i}] 缺 key")
            continue
        if not isinstance(lab, str) or not lab.strip():
            p.append(f"{func}: {key}[{i}].{k} 缺中文名 label")
        if k in seen:
            p.append(f"{func}: {key} 重复列 {k}")
        seen.add(k)
    return p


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

    present = [k for k in contract if k in EXPECTED_ORDER]
    expect = [k for k in EXPECTED_ORDER if k in contract]
    if present != expect:
        p.append(f"{func}: 键序应为 {' / '.join(expect)}（现有 {' / '.join(present)}）")

    stem = rel.rsplit("/", 1)[-1][:-3]
    if contract.get("slot") != stem:
        p.append(f"{func}: slot 必须等于文件名 {stem}（现有 {contract.get('slot')!r}）")

    rm = contract.get("run_mode")
    if rm is not None and rm not in RUN_MODES:
        p.append(f"{func}: run_mode 只能取 {'/'.join(RUN_MODES)}（现有 {rm!r}）")

    fv = contract.get("flow_verify")
    if fv is not None and fv not in FLOW_VERIFY:
        p.append(f"{func}: flow_verify 只能取 {'/'.join(FLOW_VERIFY)}（现有 {fv!r}）")

    dn = contract.get("display_name")
    if dn is not None and (not isinstance(dn, str) or not dn.strip()):
        p.append(f"{func}: display_name 必须是非空字符串")

    p += _param_domain(func, "params", contract["params"], strict=True)
    if contract.get("params_aux") is not None:
        p += _param_domain(func, "params_aux", contract["params_aux"], strict=True)

    p += _check_reads(func, contract["reads"])

    p += _col_list(func, "emit", contract["emit"], required=True)
    if contract.get("emit_aux") is not None:
        p += _col_list(func, "emit_aux", contract["emit_aux"])
    for key in ("depend_on", "calls"):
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
