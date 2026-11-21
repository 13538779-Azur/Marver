# -*- coding: utf-8 -*-
"""统一算子注册与资产登记中心

执行顺序（装饰器是调用起点）：
  区块 3 声明器（import 时执行）
    ├→ 区块 1 校验 → 查重
    │     相同      → 不写库，直接返回
    │     有差异    → bash 询问（追加 / 覆盖 / 取消）
    │     库中无    → bash 询问（确认登记）
    └→ 区块 2 写台账（def_version = make_timestamp()，全量保留）
  最终返回原函数

挂起：
  - 同义词归一（字段规整后）
  - 询问交互的自动化（当前为 bash input）
"""
import json
import re

from infra.core import db
from infra.support.time_utils import make_timestamp
from infra.contracts import conflict


# ═══════════ 区块 1：校验 + 查重 ═══════════
_NAME_RE = re.compile(r"^_?[a-z][a-z0-9_]*$")

def _validate(name, category, inputs, outputs):
    """格式校验，不合格直接 raise。"""
    if not name:
        raise ValueError("❌ name 不能为空")
    if not _NAME_RE.match(name):
        raise ValueError(f"❌ name 须为小写字母开头的字母数字下划线: {name!r}")
    cat = category or {}
    for k in ("type", "kind", "group"):
        if k not in cat:
            raise ValueError(f"❌ category 缺键 {k!r}: {category}")
    if not outputs:
        raise ValueError(f"❌ {name} 的 outputs 不能为空")
    if len(set(outputs)) != len(outputs):
        raise ValueError(f"❌ {name} 的 outputs 有重复: {outputs}")
    bad = [f for f in (inputs or []) if f in ("df", "code")]
    if bad:
        raise ValueError(f"❌ {name} 的 inputs 不应包含默认字段 {bad}")


def _load_json_list(val):
    if val is None:
        return []
    if isinstance(val, str):
        try:
            return json.loads(val)
        except Exception:
            return []
    return list(val)


def _check_conflict(name, category, outputs):
    """比对库中同名函数最新版本。

    返回 (status, existing)
      "same"      函数名 + category + outputs 全一致
      "different" 有差异（existing 为库中旧值）
      "none"      库中无此函数
    """
    rows = db.query(
        "SELECT asset_type, asset_kind, asset_group, outputs FROM asset_registry "
        "WHERE asset_type='function' AND `key`=%s "
        "ORDER BY def_version DESC LIMIT 1",
        (name,))
    if not rows:
        return "none", None

    row = rows[0]
    db_group = row["asset_group"]
    if isinstance(db_group, str):
        try:
            db_group = json.loads(db_group)
        except Exception:
            pass
    db_outputs = _load_json_list(row["outputs"])

    cat = category or {}
    same = (
        row["asset_type"] == cat.get("type", "function")
        and row["asset_kind"] == cat.get("kind", "calculate")
        and (db_group or None) == cat.get("group")
        and sorted(db_outputs) == sorted(outputs)
    )
    if same:
        return "same", None
    return "different", {"outputs": db_outputs, "group": db_group}


# ═══════════ 区块 2：台账 ═══════════
def _write_registry(name, display_name, category, inputs, outputs):
    """写 asset_registry。def_version = 当前分钟时间戳；全量保留。"""
    cat = category or {}
    group = cat.get("group")
    db.execute(
        "INSERT INTO asset_registry "
        "(asset_type, asset_kind, asset_group, `key`, def_version, display_name, "
        " dependencies, outputs, origin) "
        "VALUES (%s,%s,%s,%s,%s,%s,%s,%s,'preset') "
        "ON DUPLICATE KEY UPDATE "
        "display_name=VALUES(display_name), "
        "asset_group=VALUES(asset_group), "
        "dependencies=VALUES(dependencies), "
        "outputs=VALUES(outputs)",
        (
            cat.get("type", "function"),
            cat.get("kind", "calculate"),
            json.dumps(group, ensure_ascii=False) if group is not None else None,
            name,
            make_timestamp(),
            display_name or name,
            json.dumps(inputs or [], ensure_ascii=False),
            json.dumps(outputs or [], ensure_ascii=False),
        ),
    )


# ═══════════ 区块 3：声明器 ═══════════
def _ask(prompt):
    try:
        return input(prompt).strip()
    except EOFError:
        raise RuntimeError("非交互环境，无法询问用户；请人工确认后重试")


def declarer(name, display_name=None, category=None, inputs=None, outputs=None):
    def register(func):
        inputs_l = list(inputs or [])
        outputs_l = list(outputs or [])

        _validate(name, category, inputs_l, outputs_l)
        status, existing = _check_conflict(name, category, outputs_l)

        if status == "same":
            return func

        if status == "none":
            if conflict.is_active():
                conflict.record("new", name, {
                    "category": category, "inputs": inputs_l, "outputs": outputs_l,
                })
                return func
            print(f"\n❓ 新函数 {name}")
            print(f"   category: {category}")
            print(f"   inputs  : {inputs_l}")
            print(f"   outputs : {outputs_l}")
            ans = _ask("   确认登记？(y/n): ")
            if ans.lower() != "y":
                raise ValueError(f"用户拒绝登记: {name}")
            _write_registry(name, display_name, category, inputs_l, outputs_l)
            return func

        if conflict.is_active():
            conflict.record("different", name, {
                "db_outputs": existing["outputs"],
                "new_outputs": outputs_l,
                "category": category,
                "inputs": inputs_l,
            })
            return func
        print(f"\n⚠️ 函数 {name} 已存在，契约有差异：")
        print(f"   库中 outputs: {existing['outputs']}")
        print(f"   声明 outputs: {outputs_l}")
        ans = _ask("   如何处理？(a=追加 / m=覆盖 / n=取消): ").lower()
        if ans == "a":
            merged = list(dict.fromkeys(existing["outputs"] + outputs_l))
            _write_registry(name, display_name, category, inputs_l, merged)
        elif ans == "m":
            _write_registry(name, display_name, category, inputs_l, outputs_l)
        else:
            raise ValueError(f"用户取消更新: {name}")
        return func

    return register

# ═══════════ 函数登记（轻量，只查重，不做 DAG 契约校验） ═══════════
def register_function(name, display_name=None):
    def decorator(func):
        if not name or not _NAME_RE.match(name):
            raise ValueError(f"❌ 函数名须为小写字母开头的字母数字下划线: {name!r}")
        rows = db.query(
            "SELECT `key`, def_version FROM asset_registry "
            "WHERE asset_type='functions' AND `key`=%s "
            "ORDER BY def_version DESC LIMIT 1",
            (name,))
        if not rows:
            _write_function_registry(name, display_name or name)
            return func
        return func  # 已登记，幂等
    return decorator


def _write_function_registry(name, display_name):
    db.execute(
        "INSERT INTO asset_registry "
        "(asset_type, `key`, def_version, display_name, origin) "
        "VALUES ('functions', %s, %s, %s, 'preset') "
        "ON DUPLICATE KEY UPDATE display_name=VALUES(display_name)",
        (name, make_timestamp(), display_name),
    )

# 兼容历史调用：register_calc / register_act / register_evaluate 历史上都是 declarer 的别名（签名一致）
register_calc = declarer
register_act = declarer
register_evaluate = declarer
