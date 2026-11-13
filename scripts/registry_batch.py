# -*- coding: utf-8 -*-
"""registry_batch.py —— 批量注册临时脚本（用完删除）

只扫 calculators/ 新结构，import 所有模块，收集冲突，不阻塞。
"""
import os
import sys
import glob
import importlib
import traceback

ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)

from infra.support import conflict


def main():
    conflict.activate()

    calc_root = os.path.join(ROOT, "calculators")
    py_files = sorted(glob.glob(os.path.join(calc_root, "**", "*.py"), recursive=True))
    py_files = [f for f in py_files if os.path.basename(f) != "__init__.py"]

    print(f"🔍 扫描 {len(py_files)} 个文件...\n")

    for path in py_files:
        rel = os.path.relpath(path, ROOT)
        mod = rel.replace(os.sep, ".")[:-3]
        try:
            importlib.import_module(mod)
            print(f"  ✅ {mod}")
        except Exception as e:
            conflict.record("error", mod, {"error": str(e), "trace": traceback.format_exc()})
            print(f"  ❌ {mod}: {e}")

    recs = conflict.all_records()
    news = [r for r in recs if r["kind"] == "new"]
    diffs = [r for r in recs if r["kind"] == "different"]
    errs = [r for r in recs if r["kind"] == "error"]

    print(f"\n📊 汇总：")
    print(f"  新函数/算子（待登记）: {len(news)}")
    print(f"  契约有差异          : {len(diffs)}")
    print(f"  导入错误            : {len(errs)}")

    if errs:
        print("\n--- 导入错误 ---")
        for e in errs:
            print(f"  ❌ {e['name']}: {e['detail']['error']}")

    out = os.path.join(ROOT, "data", "registry_conflicts.json")
    conflict.dump(out)
    print(f"\n💾 冲突清单: {out}")

    conflict.deactivate()


if __name__ == "__main__":
    main()
