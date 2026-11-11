# -*- coding: utf-8 -*-
"""
【函数模板使用说明】
1. 复制本文件到目标目录，重命名为你的业务文件名（如 find_d6.py）。
2. 本文件内允许写多个函数，但必须遵守：
   - 函数名全局唯一，不能与 asset_registry 中已有函数重名。
   - 输出名（outputs）全局唯一，不能与已有字段/函数输出重名。
3. 依赖字段先查询已有函数，尽量在之前的函数增加输出。
4. 字段命名必须符合 asset_registry 已有字段命名规范，如须新增分类或字段，先询问人。
   - 【边界规则】inputs 是读取的已有资产；outputs 是函数内部新算出的字段（即使基于 inputs 派生，也属于 outputs）。
5. 测试代码不用实际注册，同样使用本格式。测试完成后进行实际注册。

【category 说明】
category 是一个 dict，描述资产归属：
  - type  : 第一层大类（function）
  - kind  : 第二层子类（calculate / act / verify / evaluate / classify）
  - group : 第三层业务分组（如 indicators / anchors / reversal），可留空 None，算法稳定后统一补

【契约变更预检】
本文件末尾附带 check_contract_changes() 函数。
- 直接运行：python infra/templates/function_template.py
  执行本地测试，不写库。
- 带 --check 运行：python infra/templates/function_template.py --check
  对比代码 vs 数据库，检测契约变更，并扫描 module_config 评估断链风险。
  返回 0 = 无风险，返回 1 = 有风险。
  如果不需要，可直接删掉 check_contract_changes() 和下方 __main__ 里的 --check 分支。
"""
import sys
import os
import json
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from infra.contracts.registry import register_calc, register_verify, register_evaluate


# ==========================================
# 块 1：calculate 类（按需保留或删除）
# ==========================================
@register_calc(
    name="你的函数名",
    display_name="中文显示名",
    category={"type": "function", "kind": "calculate", "group": "indicators"},
    inputs=["df", "xxx"],
    outputs=["result_xxx"]
)
def 你的函数名(context, params):
    df = context.get("df")
    if df is None or df.empty:
        raise ValueError("❌ 缺少输入: df")

    result_val = 0.0
    return {"result_xxx": result_val}


# ==========================================
# 块 2：verify 类（按需保留或删除）
# ==========================================
@register_verify(
    name="verify_你的函数名",
    display_name="中文校验名",
    category={"type": "function", "kind": "verify", "group": "business_mode"},
    inputs=[],
    outputs=["is_valid", "reason"]
)
def verify_你的函数名(context, params):
    required = params.get("required")
    if not required:
        return {"is_valid": True, "reason": "未指定条件，默认放行"}
    return {"is_valid": True, "reason": "校验通过"}


# ==========================================
# 块 3：evaluate 类（按需保留或删除）
# ==========================================
@register_evaluate(
    name="evaluate_你的函数名",
    display_name="中文评价名",
    category={"type": "function", "kind": "evaluate", "group": "standard_evaluator"},
    inputs=["field_name", "val", "params"],
    outputs=["zone_status"]
)
def evaluate_你的函数名(context, params):
    val = context.get("val")
    if val is None:
        raise ValueError("❌ 缺少输入: val")
    zone = "unknown"
    return {"zone_status": zone}


# ==========================================
# 本地测试块（测试时不注册）
# ==========================================
def _run_local_test():
    print("🧪 本地测试模式，不写入资产台账...")
    test_df = pd.DataFrame({"close": [10.0, 11.0], "volume": [100, 200]})
    test_context = {"df": test_df}
    test_params = {}
    print("测试 calculate:")
    res = 你的函数名(test_context, test_params)
    print("返回值:", res)


# ==========================================
# 契约变更预检（不需要可整体删掉）
# ==========================================
def check_contract_changes():
    """对比代码注册表 vs 数据库，检测契约变更，并评估对现有 DAG 工单的影响。"""
    from infra.core import db
    from infra.contracts.registry import (
        CALC_REGISTRY, CLASSIFY_REGISTRY, VERIFY_REGISTRY,
        EVALUATE_REGISTRY, ACT_REGISTRY, auto_load_all_calculators
    )

    print("🚀 开始契约变更预检...\n")
    # 清空内存，避免当前文件的占位符函数污染预检
    CALC_REGISTRY.clear()
    CLASSIFY_REGISTRY.clear()
    VERIFY_REGISTRY.clear()
    EVALUATE_REGISTRY.clear()
    ACT_REGISTRY.clear()
    auto_load_all_calculators()

    all_regs = [CALC_REGISTRY, CLASSIFY_REGISTRY, VERIFY_REGISTRY, EVALUATE_REGISTRY, ACT_REGISTRY]
    code_funcs = {}
    for reg in all_regs:
        for key, data in reg.items():
            code_funcs[key] = {"inputs": data["inputs"], "outputs": data["outputs"]}

    rows = db.query(
        "SELECT id, `key`, dependencies, outputs FROM asset_registry "
        "WHERE asset_type='function' AND is_active=1", as_df=True)
    db_funcs = {}
    if rows is not None and not rows.empty:
        for _, r in rows.iterrows():
            ins = r["dependencies"]
            outs = r["outputs"]
            if isinstance(ins, str): ins = json.loads(ins)
            if isinstance(outs, str): outs = json.loads(outs)
            db_funcs[r["key"]] = {"inputs": ins or [], "outputs": outs or []}

    to_add, to_del, modified = [], [], []
    for k, v in code_funcs.items():
        if k not in db_funcs:
            to_add.append(k)
        else:
            db_v = db_funcs[k]
            if set(v["inputs"]) != set(db_v["inputs"]) or set(v["outputs"]) != set(db_v["outputs"]):
                modified.append({
                    "key": k,
                    "old_inputs": db_v["inputs"], "new_inputs": v["inputs"],
                    "old_outputs": db_v["outputs"], "new_outputs": v["outputs"]
                })
    for k in db_funcs:
        if k not in code_funcs:
            to_del.append(k)

    affected = []
    risky = set(to_del + [m["key"] for m in modified])
    if risky:
        wo_rows = db.query(
            "SELECT module, def_version, payload FROM module_config WHERE module='work_order_dag'",
            as_df=True)
        if wo_rows is not None and not wo_rows.empty:
            for _, r in wo_rows.iterrows():
                payload = r["payload"]
                if isinstance(payload, str):
                    try: payload = json.loads(payload)
                    except: continue
                hit = set()
                for n in payload.get("nodes", []):
                    n_type = n.get("type") or n.get("data", {}).get("type")
                    if n_type in risky:
                        hit.add(n_type)
                if hit:
                    affected.append({"version": r["def_version"], "hit": list(hit)})

    has_risk = bool(to_del or modified)

    if to_add:
        print(f"🟢 新增函数 ({len(to_add)}): {', '.join(to_add)}")
    if to_del:
        print(f"\n🔴 高危 删除函数 ({len(to_del)}): {', '.join(to_del)}")
    if modified:
        print(f"\n🟠 契约变更 ({len(modified)}):")
        for m in modified:
            print(f"  - {m['key']}:")
            if set(m["old_inputs"]) != set(m["new_inputs"]):
                print(f"    输入: {m['old_inputs']} -> {m['new_inputs']}")
            if set(m["old_outputs"]) != set(m["new_outputs"]):
                print(f"    输出: {m['old_outputs']} -> {m['new_outputs']}")
    if affected:
        print(f"\n⚠️ 受影响 DAG 工单:")
        for a in affected:
            print(f"  - {a['version']} 引用: {', '.join(a['hit'])}")

    if not has_risk and not to_add:
        print("✅ 无契约变更。")
    elif not has_risk:
        print("\n✅ 仅新增，不影响现有流程。")
    return has_risk


if __name__ == "__main__":
    if "--check" in sys.argv:
        sys.exit(1 if check_contract_changes() else 0)
    else:
        _run_local_test()
