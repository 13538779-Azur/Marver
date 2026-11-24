"""
patch_run_by_plan.py —— /api/workflow/run 支持只传 plan_name

改法：在 execute_dag_api 里，req.nodes 为空且给了 plan_name 时，
从 runs/workflow/<plan>.json 读回 nodes/edges（并复用已存的 plan）。

跑法：cd /Users/Roni/Desktop/Marver && python3 patch_run_by_plan.py
"""
import py_compile
import shutil
from pathlib import Path

P = Path("infra/api/api_workflow.py")
if not P.exists():
    raise SystemExit("找不到 infra/api/api_workflow.py")

src = P.read_text(encoding="utf-8")
shutil.copyfile(P, P.with_name("api_workflow.py.bak"))

old = '''        nodes = [n.model_dump() for n in req.nodes]
        edges = [e.model_dump() for e in req.edges]
        plan = workflow.build_plan(nodes, edges)'''

new = '''        if not req.nodes and req.plan_name:
            stored = store_local.load_plan(req.plan_name) or {}
            nodes = stored.get("nodes") or []
            edges = stored.get("edges") or []
            plan = stored.get("plan") or workflow.build_plan(nodes, edges)
        else:
            nodes = [n.model_dump() for n in req.nodes]
            edges = [e.model_dump() for e in req.edges]
            plan = workflow.build_plan(nodes, edges)'''

if old in src:
    src = src.replace(old, new, 1)
    print("已改为：nodes 为空时按 plan_name 读盘")
else:
    print("!! 未匹配 nodes/edges/plan 三行，请贴 execute_dag_api 前 12 行")
    raise SystemExit(1)

P.write_text(src, encoding="utf-8")
py_compile.compile(str(P), doraise=True)
print("py_compile 通过；备份 api_workflow.py.bak")
