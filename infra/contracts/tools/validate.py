#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
契约自动校验 v1
范围：
  L0 schema 自检
  L1 实例 ↔ schema（读 __contract__ 块）
  L2 id 派生与唯一性
  L3 规则引用可解析（pending 只告警）
错误语言固定四类：缺失 / 多余 / 冲突 / 越界
用法：python3 arch/tools/validate.py
"""
from __future__ import annotations

import ast
import re
import sys
from pathlib import Path
from infra.contracts.tools.scan_local import scan_local
import yaml

ROOT = Path(__file__).resolve().parents[2]
ARCH = ROOT / "arch"
SCHEMA = ARCH / "schema"
sys.path.insert(0, str(ARCH / "tools"))
from contract_id import make_id  # noqa: E402

COND_RE = re.compile(r"(如果|否则|\bif\b|\belse\b)", re.IGNORECASE)
PLACEHOLDER_RE = re.compile(r"(占位|placeholder|中文显示名|your_function_name|your_lib_name)", re.IGNORECASE)
SKIP_TEXT = {"display_name", "note", "meaning", "desc", "title", "does", "not_does"}

ERRORS: list[tuple[str, str, str]] = []
WARNS: list[tuple[str, str]] = []
IDS: dict[str, str] = {}


def err(cls, where, msg): ERRORS.append((cls, where, msg))
def warn(where, msg): WARNS.append((where, msg))


def load():
    sch, extra = {}, {}
    for p in sorted(SCHEMA.glob("*.schema.yaml")):
        d = yaml.safe_load(p.read_text(encoding="utf-8"))
        sch[d["schema_id"]] = d
    for name in ("groups.yaml", "rules.yaml"):
        p = SCHEMA / name if (SCHEMA / name).exists() else ARCH / "rules" / name
        if p.exists():
            extra[name] = yaml.safe_load(p.read_text(encoding="utf-8"))
    return sch, extra


def check_val(spec, val, path, sch):
    t = spec.get("type")
    base = {"str": str, "bool": bool, "list": list, "map": dict}.get(t)
    if base and not isinstance(val, base):
        return err("冲突", path, f"应为 {t}，实际 {type(val).__name__}")
    if t == "str" and "enum" in spec and val not in spec["enum"]:
        err("冲突", path, f"非法取值 {val!r}，允许 {spec['enum']}")
    if t == "str" and "pattern" in spec and not re.match(spec["pattern"], val):
        err("越界", path, f"命名越界：{val!r}")
    if t == "list":
        if spec.get("min") and len(val) < spec["min"]:
            err("缺失", path, f"至少 {spec['min']} 项")
        for i, v in enumerate(val):
            sub = f"{path}[{i}]"
            it = spec.get("item")
            if isinstance(it, str):
                check_val({"type": it}, v, sub, sch)
            elif isinstance(it, dict):
                # item["type"] 为字符串 → 值规格；为 dict → 字段清单
                if isinstance(it.get("type"), str):
                    check_val(it, v, sub, sch)
                else:
                    check_obj(it, v, sub, sch)
    if t == "map" and spec.get("fields"):
        check_obj(spec["fields"], val, path, sch)
    if spec.get("schema") and spec["schema"] in sch:
        check_obj(sch[spec["schema"]]["axes"], val, path, sch)


def check_obj(fields, obj, path, sch):
    if not isinstance(obj, dict):
        return err("冲突", path, "应为 map")
    for k in obj:
        if k not in fields:
            err("多余", f"{path}.{k}", "schema 未定义该字段")
    for k, spec in fields.items():
        if obj.get(k) is None:
            if spec.get("required"):
                err("缺失", f"{path}.{k}", "必填字段缺失")
            continue
        check_val(spec, obj[k], f"{path}.{k}", sch)


def scan_cond(node, path):
    if isinstance(node, dict):
        for k, v in node.items():
            if k in SKIP_TEXT or k in {"from", "type", "kind", "group", "ref", "status", "guard", "layer"}:
                continue
            scan_cond(v, f"{path}.{k}")
    elif isinstance(node, list):
        for i, v in enumerate(node):
            scan_cond(v, f"{path}[{i}]")
    elif isinstance(node, str) and COND_RE.search(node):
        err("冲突", path, f"契约内出现条件表达：{node!r}")


def parse_module(path: Path, is_lib: bool):
    where = path.name
    tree = ast.parse(path.read_text(encoding="utf-8"))
    contract, funcs = None, []
    for node in tree.body:
        if isinstance(node, ast.Assign) and getattr(node.targets[0], "id", "") == "__contract__":
            try:
                contract = ast.literal_eval(node.value)
            except Exception as e:
                err("冲突", f"{where}.__contract__", f"必须为纯字面量：{e}")
        if isinstance(node, ast.FunctionDef) and not node.name.startswith("_"):
            funcs.append(node.name)
    if contract is None:
        err("缺失", f"{where}.__contract__", "缺少契约块")
    if len(funcs) != 1:
        err("冲突", f"{where}", f"模块必须只有 1 个公开函数，实际 {funcs}")
    name = funcs[0] if len(funcs) == 1 else None
    if name:
        nid = make_id(name)
        if nid in IDS:
            err("冲突", f"{where}", f"id 重复：{nid} 与 {IDS[nid]} 同名节点")
        IDS[nid] = f"{where}:{name}"
    return contract, name


def semantic(c, name, where, sch, extra):
    cat = c.get("category") or {}
    if "category" in c:
        reg = (extra.get("groups.yaml") or {}).get("groups") or {}
        if cat.get("group") and reg and cat["group"] not in reg:
            err("越界", f"{where}.category.group", f"未登记 group：{cat['group']!r}")
    kind = cat.get("kind")
    names = [e.get("name") for e in (c.get("emit") or []) if isinstance(e, dict)]
    if kind != "verify" and "decision" in names:
        err("冲突", f"{where}.emit", f"{kind} 不得产出 decision")
    if kind == "verify" and names != ["decision"]:
        err("冲突", f"{where}.emit", f"verify 的 emit 必须恰为 ['decision']，实际 {names}")
    for g in c.get("params") or []:
        if isinstance(g, dict) and g.get("group") in (g.get("items") or []):
            err("冲突", f"{where}.params", f"group 与 item 同名：{g.get('group')}")
    rules = (extra.get("rules.yaml") or {}).get("rules") or {}
    for r in c.get("rules") or []:
        ref = r.get("ref") if isinstance(r, dict) else None
        if ref and rules and ref not in rules:
            err("越界", f"{where}.rules", f"未登记的规则：{ref!r}")
        elif ref and (rules.get(ref) or {}).get("status") == "pending":
            warn(f"{where}.rules", f"规则未定稿：{ref}")
    scan_cond(c, where)
    if c.get("status") == "active" and PLACEHOLDER_RE.search(str(c)):
        err("冲突", f"{where}.__contract__", "active 节点仍含模板占位值")
    if c.get("status") == "draft" and PLACEHOLDER_RE.search(str(c)):
        warn(f"{where}.__contract__", "draft 节点仍含占位值（未完成的显性债务）")

def walk():
    files = scan_local()["files"]
    for base, is_lib in ((ROOT / "ops", False), (ROOT / "lib", True)):
        if not base.exists():
            err("缺失", str(base.relative_to(ROOT)), "目录缺失")
            continue
        prefix = base.relative_to(ROOT).as_posix() + "/"
        for item in files:
            if not item["path"].startswith(prefix) or not item["path"].endswith(".py"):
                continue
            p = ROOT / item["path"]
            if p.name.startswith("_") or p.name == "__init__.py":
                continue
            yield p, is_lib


def main():
    sch, extra = load()
    for sid in ("category", "operator", "function", "id"):
        if sid not in sch:
            err("缺失", f"schema/{sid}", "schema 文件缺失")
    files = list(walk())
    for p, is_lib in files:
        where = str(p.relative_to(ROOT))
        c, name = parse_module(p, is_lib)
        if not isinstance(c, dict):
            continue
        sid = "function" if is_lib else "operator"
        spec = sch.get(sid)
        if spec is None:
            err("缺失", f"schema/{sid}", "缺少对应 schema")
            continue
        for f in spec.get("forbidden_fields") or []:
            if f in c:
                err("多余", f"{where}.__contract__.{f}", "该字段由系统派生，禁止手写")
        filtered = {k: v for k, v in c.items() if k not in (spec.get("forbidden_fields") or [])}
        check_obj(spec["fields"], filtered, f"{where}.__contract__", sch)
        if not is_lib:
            semantic(c, name, where, sch, extra)
        scan_cond(c, where)

    seen = set()
    for cls, where, msg in ERRORS:
        if (cls, where, msg) in seen:
            continue
        seen.add((cls, where, msg))
        print(f"[{cls}] {where} —— {msg}")
    for where, msg in WARNS:
        print(f"[警告] {where} —— {msg}")
    if not ERRORS:
        print(f"通过：{len(files)} 个节点，{len(IDS)} 个 id，0 处差异")
        return 0
    print(f"失败：{len(ERRORS)} 处差异")
    return 1


if __name__ == "__main__":
    sys.exit(main())
