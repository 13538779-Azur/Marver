# -*- coding: utf-8 -*-
"""Strategy runner —— 扫 Task 目录，按 TASK_ORDER 顺序跑。

不依赖包机制，直接按文件路径加载 Task 的 __init__.py。
加载时把 Task 目录临时加入 sys.path，让 Task 内部的同级 import 能工作。

文件命名规则：Manifest_T{num}.py / Strategy_T{num}.py / Params_T{num}.py
其中 {num} 从文件夹名 Task{num}_XXX 提取。
"""
import importlib.util
import sys
from pathlib import Path

# 把项目根挂进 sys.path，让 Task 里能 import core.xxx
_PROJECT_ROOT = Path(__file__).parent.parent
if str(_PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(_PROJECT_ROOT))

STRATEGIES_DIR = Path(__file__).parent

# 默认数据读取时间范围
DEFAULT_TIME_RANGE = {"start": "2025-06-01", "end": "end"}


def _load_from_file(mod_name, file_path, task_dir):
    """按文件路径加载一个模块；把 task_dir 临时挂到 sys.path。"""
    sys.path.insert(0, str(task_dir))
    try:
        spec = importlib.util.spec_from_file_location(mod_name, file_path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod
    finally:
        sys.path.remove(str(task_dir))


def _task_num(task_mod):
    """从 Task 模块名提取编号。Task01_BasePick → 01"""
    return task_mod.__name__.split("_")[0].replace("Task", "")


def discover():
    """扫 strategy/Task* 目录，注册有 TASK_NAME 的模块。"""
    registry = {}
    for d in sorted(STRATEGIES_DIR.glob("Task*")):
        if not d.is_dir():
            continue
        entry = d / "__init__.py"
        if not entry.exists():
            continue
        mod = _load_from_file(d.name, entry, d)
        if hasattr(mod, "TASK_NAME"):
            registry[mod.TASK_NAME] = mod
    return registry


def all_tasks(registry):
    """按 TASK_ORDER 排序。"""
    return sorted(registry.values(), key=lambda m: m.TASK_ORDER)


def _get_manifest(task_mod):
    """读 Task 同目录的 Manifest_T{num}.py。"""
    from importlib import import_module
    task_dir = Path(task_mod.__file__).parent
    num = _task_num(task_mod)
    sys.path.insert(0, str(task_dir))
    try:
        manifest_mod = import_module(f"Manifest_T{num}")
        return getattr(manifest_mod, "MANIFEST", {})
    except Exception:
        return {}
    finally:
        sys.path.remove(str(task_dir))


def _build_changes(tasks, time_range):
    """收集各 Task 的参数 hash + 策略 hash，组装本次变更清单。"""
    from datetime import datetime
    from importlib import import_module
    from infrastructure.core.loader import hash_params, hash_file

    changes = {
        "时间": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "取值范围": f"{time_range['start']} ~ {time_range['end']}",
        "任务hash": {},
    }
    for t in tasks:
        try:
            task_dir = STRATEGIES_DIR / t.__name__
            num = _task_num(t)
            sys.path.insert(0, str(task_dir))
            params_mod = import_module(f"Params_T{num}")
            sys.path.pop(0)

            entry = {
                "params":   hash_params(params_mod.get_params()),
                "strategy": hash_file(task_dir / f"Strategy_T{num}.py"),
            }

            # ── T01 特例：额外算 GE hash（eva_* + W_dstart_lo/hi）──
            if t.TASK_NAME == "T01":
                try:
                    from strategy.common.params_com import PARAMS_COM
                    t01_params = params_mod.get_params()
                    ge_input = {
                        **{k: v["value"] for k, v in PARAMS_COM.items()},
                        "w_dstart_lo": t01_params.get("w_dstart_lo"),
                        "w_dstart_hi": t01_params.get("w_dstart_hi"),
                    }
                    entry["ge_hash"] = hash_params(ge_input)
                except Exception as e:
                    print(f"[runner] T01 GE hash 失败: {e}")

            changes["任务hash"][t.TASK_NAME] = entry
        except Exception as e:
            print(f"[runner] 变更清单跳过 {t.TASK_NAME}: {e}")
    return changes

def run_pipeline(ctx=None, time_range=None, from_task=None, until=None):
    """跑 pipeline。

    until：只跑到指定 Task（含），之后的 Task 不执行。
           如 until="T01" → 只跑 T01。
           None → 全跑。
    """
    from infrastructure.core.loader import (
        init_userbase, load_user_daily,
        gen_run_id, save_run_changes, load_last_run_changes,
        run_stats,
    )


    # Init：前置数据加载
    init_userbase()
    load_user_daily()

    # 时间范围
    time_range = time_range or DEFAULT_TIME_RANGE

    registry = discover()
    tasks = all_tasks(registry)

    # ── from_task / until 过滤（5 种工作模式）──
    lo, hi = None, None
    if from_task:
        for t in tasks:
            if t.TASK_NAME == from_task:
                lo = t.TASK_ORDER
                break
        if lo is None:
            print(f"[runner] 未找到 from_task={from_task}")
    if until:
        for t in tasks:
            if t.TASK_NAME == until:
                hi = t.TASK_ORDER
                break
        if hi is None:
            print(f"[runner] 未找到 until={until}")

    if lo is not None or hi is not None:
        lo = lo if lo is not None else 0
        hi = hi if hi is not None else 999
        tasks = [t for t in tasks if lo <= t.TASK_ORDER <= hi]
        print(f"[runner] from_task={from_task} until={until}，跑 {len(tasks)} 个 Task")

    print(f"[runner] 扫到 {len(tasks)} 个 Task：")
    for t in tasks:
        print(f"  - {t.TASK_ORDER:02d}  {t.TASK_NAME}  {t.TASK_DESC}")
    print()

    # ── 变更清单 ──
    run_id = gen_run_id()
    cur_changes  = _build_changes(tasks, time_range)
    last_changes = load_last_run_changes(exclude_run_id=run_id)
    save_run_changes(run_id, cur_changes)
    print(f"[runner] run_id = {run_id}")

    ctx = dict(ctx or {})
    ctx["run_id"]        = run_id
    ctx["time_range"]    = time_range
    ctx["cur_snapshot"]  = cur_changes
    ctx["last_snapshot"] = last_changes
    ctx["ran_tasks"]     = set()

    for t in tasks:
        out = t.run(ctx) or {}
        skipped = out.pop("_skipped", False)
        ctx.update(out)
        if not skipped:
            ctx["ran_tasks"].add(t.TASK_NAME)


    # 统计收尾
    run_stats(ctx)

    return ctx


if __name__ == "__main__":
    run_pipeline()