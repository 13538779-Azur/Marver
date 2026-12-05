# -*- coding: utf-8 -*-
"""schema_calculator.py —— 算法契约的规则层（唯一立法处）

只判定，不做 IO：不读文件、不写盘、不 import 装配器、不执行算法。
输入是 registry 交来的事实（相对路径 + json 契约 + 顶层函数名清单），
输出是问题清单：空列表 = 合法，非空 = 进 problems、不进树。

规则清单
  1 路径：algorithm/<type>/<group>/<file>.py，type ∈ TYPES，各段小写命名
  2 一对一：一个函数一份契约，直接绑在函数上；多一份、少一份都报
  3 字段：必填 params/emit/depend_on（display_name 缺失只告警，不判 fail）；
     节点（operators）另必填 reads（可写 []）；可选 run_mode/slot/calls/emit_aux/params_aux；
     rules 已弃用，写了不报错；status/guard 已删除，写了报越界字段；
     通用件（既无 emit 也无 depend_on）只登记事实，不参与必填校验
  4 取值：节点 params 一律 {type,default,desc}，裸值判 fail；基础算子与 analysis 的 params
     用 {键: 默认值}（默认值即契约）；slot 对节点必须等于文件名，对函数必须为空；
     emit 非空列表；其余列表不重复
  5 隔离：函数上禁止装饰器；文件里禁止 import 装配器（契约写在函数自己的 __contract__ 上）
  6 豁免：CONFIG_TYPES（labels）只判路径，其余规则一律不适用
"""
from __future__ import annotations

import re

TYPES = ("calculators", "operators", "pipeline", "labels", "analysis")
# 配置域：物理进树，但不判算子契约（labels 的契约在 DB 的标签定义与参数里）
CONFIG_TYPES = ("labels", "pipeline")
NODE_TYPE = "operators"

REQUIRED_KEYS = ("params", "emit", "depend_on")
NODE_REQUIRED = ("reads",)                          # 节点必填，可写 []
WARN_KEYS = ("display_name",)
OPTIONAL_KEYS = ("run_mode", "slot", "calls", "emit_aux", "params_aux", "reads")
LEGACY_KEYS = ("rules",)                             # 已弃用，写了不报错
CONTRACT_KEYS = REQUIRED_KEYS + OPTIONAL_KEYS       # 兼容旧引用

SLOT_RE = re.compile(r"^[a-z][a-z0-9_]*(\.[a-z0-9_]+)*$")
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


# ── 2 一对一 ─────────────────────────────────────────────
def check_pairing(pairs, func_names, kind: str = "") -> list[str]:
    """pairs = [(函数名, 该函数自己那一份契约)]

    没有集合、没有用函数名做键的索引：契约绑在函数上。
    过滤只对文件名（_ 开头不注册），函数名带下划线照样要有契约。
    """
    p: list[str] = []
    seen = {}
    for func, _c in pairs:
        seen[func] = seen.get(func, 0) + 1
    for func, n in sorted(seen.items()):
        if n > 1:
            p.append(f"{func}: 有 {n} 份契约（一个函数只能一份）")
    actual = set(func_names)
    for func in sorted(set(seen) - actual):
        p.append(f"悬空契约：{func} 在文件里没有这个函数")
    for func in sorted(actual - set(seen)):
        if kind == NODE_TYPE:
            if func != "_run" and not func.startswith("_"):
                p.append(f"节点文件只允许 _run 对外，辅助函数请以 _ 开头：{func}")
            continue
        p.append(f"缺契约：函数 {func} 没有自己的契约")
    return p


# ── 2b 形态：节点 vs 纯函数 ───────────────────────────────
def check_shape(rel: str, pairs) -> list[str]:
    """节点形态（operators）：一文件恰好 1 个顶层函数。
       函数形态（其他 type）：可多函数逐函数注册，slot 必须为空。"""
    kind = rel.split("/")[0]
    p: list[str] = []
    if kind == NODE_TYPE:
        if len(pairs) != 1:
            p.append(f"{rel}: 节点形态要求 1 份契约（现有 {len(pairs)} 个）")
        elif pairs and pairs[0][0] != "_run":
            p.append(f"{rel}: 节点入口必须叫 _run（现有 {pairs[0][0]}）")
        stem = rel.rsplit("/", 1)[-1][:-3]
        for _f, c in pairs:
            if isinstance(c, dict) and c.get("slot") != stem:
                p.append(f"{rel}: slot 必须等于文件名 {stem}（现有 {c.get('slot')!r}）")
    else:
        for func, c in pairs:
            if isinstance(c, dict) and c.get("slot"):
                p.append(f"{func}: {kind} 是函数层，slot 必须为空（现有 {c['slot']}）")
    return p


# ── 3/4 字段与取值 ───────────────────────────────────────
def _str_list(func: str, key: str, value) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(x, str) and x for x in value):
        return [f"{func}: {key} 必须是字符串列表"]
    if len(set(value)) != len(value):
        return [f"{func}: {key} 有重复字段"]
    return []


READS_KEYS = ("table", "cols", "where")


def _check_reads(func: str, reads) -> list[str]:
    """reads：声明要读的表，[{table, cols, where}]；where 写 context 键名。"""
    if not isinstance(reads, list):
        return [f"{func}: reads 必须是列表"]
    p: list[str] = []
    for i, r in enumerate(reads):
        if not isinstance(r, dict):
            p.append(f"{func}: reads[{i}] 必须是 dict")
            continue
        for k in sorted(set(r) - set(READS_KEYS)):
            p.append(f"{func}: reads[{i}] 越界字段 {k}")
        if not isinstance(r.get("table"), str) or not r.get("table"):
            p.append(f"{func}: reads[{i}].table 必须是非空字符串")
        cols = r.get("cols")
        if not isinstance(cols, list) or not cols or not all(isinstance(c, str) and c for c in cols):
            p.append(f"{func}: reads[{i}].cols 必须是非空字符串列表")
        if not isinstance(r.get("where"), str) or not r.get("where"):
            p.append(f"{func}: reads[{i}].where 必须是非空字符串")
    return p


SCALAR_TYPES = ("number", "text")


def _param_domain(func: str, key: str, value, kind: str = "") -> list[str]:
    """params 只收标量；params_aux 允许 dict，但 object 必须给 default（键序来源）。"""
    p: list[str] = []
    if not isinstance(value, dict):
        return [f"{func}: {key} 必须是 dict"]
    for k, spec in value.items():
        if not isinstance(spec, dict):
            if kind == NODE_TYPE:
                p.append(f"{func}: {key}.{k} 必须是 {{type, default, desc}}，禁止裸值")
            continue
        t = spec.get("type", "text")
        if key == "params" and t not in SCALAR_TYPES:
            p.append(f"{func}: params.{k} 类型是 {t}，主参数域只允许 {'/'.join(SCALAR_TYPES)}（dict 参数属于 analysis，写进 params_aux）")
        if t == "object" and not isinstance(spec.get("default"), dict):
            p.append(f"{func}: {key}.{k} 是 object，必须给 default（键序来源）")
    return p


def check_contract(func: str, contract, kind: str = "") -> list[str]:
    if not isinstance(contract, dict):
        return [f"{func}: 契约不是 dict"]

    p: list[str] = []
    allowed = set(REQUIRED_KEYS) | set(OPTIONAL_KEYS) | set(LEGACY_KEYS) | set(WARN_KEYS)
    extra = set(contract) - allowed
    need = set(REQUIRED_KEYS) | (set(NODE_REQUIRED) if kind == NODE_TYPE else set())
    missing = need - set(contract)
    for k in sorted(extra):
        p.append(f"{func}: 越界字段 {k}")

    # 通用件：既无 emit 也无 depend_on —— 不占 context 键、不产 context 键，只登记事实
    if "emit" not in contract and "depend_on" not in contract:
        return p

    for k in sorted(missing):
        p.append(f"{func}: 缺字段 {k}")
    if p:
        return p

    if "display_name" in contract:
        dn = contract["display_name"]
        if not isinstance(dn, str) or not dn.strip():
            p.append(f"{func}: display_name 必须是非空字符串")
    else:
        p.append(f"⚠ {func}: 建议填写 display_name（只影响 naming 与面板显示）")

    slot = contract.get("slot", "")
    if not isinstance(slot, str):
        p.append(f"{func}: slot 必须是字符串（空串=纯函数）")
    elif slot and not SLOT_RE.match(slot):
        p.append(f"{func}: slot 格式不合法：{slot}")

    run_mode = contract.get("run_mode")
    if run_mode is not None and not isinstance(run_mode, str):
        p.append(f"{func}: run_mode 必须是字符串")

    p += _param_domain(func, "params", contract["params"], kind)

    params_aux = contract.get("params_aux")
    if params_aux is not None:
        p += _param_domain(func, "params_aux", params_aux, kind)

    if "reads" in contract:
        p += _check_reads(func, contract["reads"])

    # emit 写全且不允许为空——不产列的工具也要给它产出的那个值起名
    emit = contract["emit"]
    p += _str_list(func, "emit", emit)
    if isinstance(emit, list) and not emit:
        p.append(f"{func}: emit 不能为空（工具也要给产出值起名）")

    # 可选列表键：给了才校验（允许空列表）
    for key in ("emit_aux", "depend_on", "calls"):
        if key in contract:
            p += _str_list(func, key, contract[key])

    return p


# ── 5 隔离 ─────────────────────────────────────────────
BANNED_IMPORTS = ("infra.contracts.registry",)


def check_decorators(decorators) -> list[str]:
    """decorators = [(函数名, 装饰器表达式原文)]，一处都不允许"""
    p: list[str] = []
    for func, src in decorators:
        p.append(f"{func}: 禁止装饰器 @{src}（契约写在函数自己的 __contract__ 上）")
    return p


def check_imports(imports) -> list[str]:
    """imports = [被 import 的模块路径原文]"""
    p: list[str] = []
    for m in imports:
        if any(m == b or m.startswith(b + ".") for b in BANNED_IMPORTS):
            p.append(f"禁止 import 装配器：{m}")
    return p


# ── 唯一入口 ────────────────────────────────────────────
def check(rel: str, pairs, func_names, decorators=(), imports=()) -> list[str]:
    """registry 只需调这一个。返回问题清单，空则合法。"""
    problems = check_path(rel)
    if problems:
        return problems
    if rel.split("/")[0] in CONFIG_TYPES:
        return problems  # 配置域：只判路径，一对一/字段/隔离不适用
    kind = rel.split("/")[0]
    problems += check_pairing(pairs, func_names, kind)
    for func, c in pairs:
        problems += check_contract(func, c, kind)
    problems += check_shape(rel, pairs)
    problems += check_decorators(decorators)
    problems += check_imports(imports)
    return problems
