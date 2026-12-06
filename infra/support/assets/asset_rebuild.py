# -*- coding: utf-8 -*-
"""asset_rebuild.py —— 资产扫描、重构快照读写、核心业务支撑

role: 资产域旧实现：扫资产、读写重构快照、把函数与问题装配进树，并承载看板与任务相关逻辑
not_do: 不承担 HTTP 出入口（api_assets / api_git）、不判契约（registry）、不判四段（file_check）
surface: get_architect_tree_data(refresh=False) / scan_assets() / get_latest_snapshot() / save_snapshot(board_data, active_tasks_data) / update_board_logic(data) / set_current_task_logic(line_content) / get_git_logs_data(last_hash) / execute_git_logic(last_hash, message) / update_task_state_logic(action, path, node)
debt: 看板体系退场在即（api_task / state_light_logic / 树上的 taskData 与状态灯），本文件随同批下线，其间不演进
"""
import ast
import glob
import json
import os
from datetime import datetime
from pathlib import Path
from infra.core.paths import BASE_DIR, REBUILD_DIR
from infra.support.tools.time_utils import make_timestamp
from infra.support.tools.scan_local import scan_local
# 👈 业务层唯一允许调用 core 的地方
from infra.support.git_executor import get_current_hash, get_recent_logs, commit_all

# ==================== 架构树与资产扫描 ====================

def _split_problems(problems: list) -> dict:
    """把 'path: msg' 归并成 {path: [msg, ...]}；对不上路径的原样留在 '' 下"""
    per: dict = {}
    for p in problems:
        path, sep, msg = p.partition(": ")
        if sep and path.endswith(".py"):
            per.setdefault(path, []).append(msg)
        else:
            per.setdefault("", []).append(p)
    return per


def _attach_functions(tree: dict) -> dict:
    """把 registry 的装配结果挂成文件节点的子级：目录 → 文件 → 函数

    返回 {"attached": 函数数, "problems": registry 交出的问题清单}
    """
    from infra.contracts.registry import build as build_registry

    reg = build_registry()
    index = {}

    def walk(node):
        if node.get("path"):
            index[node["path"]] = node
        for c in node.get("children") or []:
            walk(c)

    walk(tree)

    attached = 0
    for n in reg["nodes"]:
        fnode = index.get(n["path"])
        if fnode is None:
            continue
        fnode.setdefault("children", [])
        fnode["children"].append({
            "name": n["func"],
            "path": f'{n["path"]}#{n["func"]}',
            "type": "function",
            "slot": n["slot"],
            "is_node": n["is_node"],
            "contract": n["contract"],
        })
        attached += 1

    # 问题同步到文件：谁的问题归谁，文件节点带 problems 与条数
    per_path = _split_problems(reg["problems"])
    for path, items in per_path.items():
        fnode = index.get(path)
        if fnode is None:
            continue
        fnode["problems"] = items
        fnode["problem_count"] = len(items)

    return {"attached": attached, "problems": reg["problems"]}


def _attach_problems(tree: dict, problems: list) -> int:
    """根目录下一级固定置顶一个问题节点；0 条也显示（无子项，不可展开）"""
    tree.setdefault("children", []).insert(0, {
        "name": f"契约问题（{len(problems)}）",
        "path": None,
        "type": "registry_problem",
        "children": [
            {"name": p, "path": None, "type": "registry_problem_item", "children": []}
            for p in problems
        ],
    })
    return len(problems)


def get_architect_tree_data(refresh: bool = False) -> dict:
    """refresh=True 才扫描并重写 architect.json（唯一遍历器：scan_local）；默认纯读，缺失返回 {}"""
    target = os.path.join(REBUILD_DIR, "architect.json")
    if not refresh:
        try:
            with open(target, "r", encoding="utf-8") as f:
                return json.load(f)
        except FileNotFoundError:
            return {}
    obj = scan_local()
    tree = obj["tree"]
    result = _attach_functions(tree)
    tree["function_count"] = result["attached"]
    tree["problem_count"] = _attach_problems(tree, result["problems"])
    tree["generated_at"] = obj["generated_at"]
    with open(target, "w", encoding="utf-8") as f:
        json.dump(tree, f, ensure_ascii=False, indent=2)
    return tree


def scan_assets() -> list[dict]:
    """旧资产链路：从 scan_local 的文件清单取 calculators/ 的 .py"""
    result = []
    for item in scan_local()["files"]:
        rel = item["path"]
        parts = rel.split("/")
        if not rel.endswith(".py") or len(parts) < 3 or parts[0] != "calculators":
            continue
        try:
            module = ast.parse((Path(BASE_DIR) / rel).read_text(encoding="utf-8"))
        except SyntaxError:
            continue
        for node in module.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                result.append({"category": parts[1], "file": "/".join(parts[1:]), "func": node.name})
    return result

# ==================== 快照读写 ====================
def get_latest_snapshot() -> dict:
    pattern = os.path.join(REBUILD_DIR, "*", "rebuild_task_*.json")
    files = glob.glob(pattern)
    if not files:
        return {
            "board": {
                "plan_spec": "",
                "current_task": {"title": "", "intent": "", "start_git": ""},
                "last_git": "",
                "history": []
            },
            "active_tasks": {}
        }
    files.sort(reverse=True)
    latest_file = files[0]
    try:
        with open(latest_file, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {
            "board": {"plan_spec": "读取失败", "current_task": {}, "last_git": "", "history": []},
            "active_tasks": {}
        }

def save_snapshot(board_data: dict, active_tasks_data: dict) -> str:
    ts = make_timestamp()
    today_str = datetime.now().strftime("%Y%m%d")
    daily_dir = os.path.join(REBUILD_DIR, today_str)
    os.makedirs(daily_dir, exist_ok=True)
    payload = {
        "board": board_data,
        "active_tasks": active_tasks_data
    }
    filename = f"rebuild_task_{ts}.json"
    target = os.path.join(daily_dir, filename)
    with open(target, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    return target

# ==================== 业务逻辑调度区 ====================

def update_board_logic(data: dict) -> dict:
    """更新看板数据，并自动拉取当前 hash 打标记"""
    snapshot = get_latest_snapshot()
    board = data
    
    current_hash = get_current_hash()
    if current_hash and "current_task" in board and board["current_task"]:
        board["current_task"]["mark_git"] = current_hash
        
    snapshot["board"] = board
    save_snapshot(board, snapshot.get("active_tasks", {}))
    return board

def set_current_task_logic(line_content: str) -> dict:
    """纯业务逻辑：将指定行设为当前任务，并挂起旧的主任务"""
    snapshot = get_latest_snapshot()
    board = snapshot.get("board", {})
    active_tasks = snapshot.get("active_tasks", {})
    
    line = line_content.strip()
    group_id = f"g_{int(datetime.now().timestamp() * 1000)}"

    # 1. 遍历并挂起所有正在修改的旧任务
    for key, state in active_tasks.items():
        if state.get("status") in ["modifying", "doing"]:
            state["status"] = "hung"

    # 2. 将当前行设为新的主线任务
    if line not in active_tasks:
        active_tasks[line] = {
            "role": "main",
            "level": "task", 
            "status": "modifying",
            "group_id": group_id
        }
    else:
        active_tasks[line]["role"] = "main"
        active_tasks[line]["status"] = "modifying"
        if active_tasks[line].get("level") == "file":
            active_tasks[line]["level"] = "task"
        if "group_id" not in active_tasks[line]:
            active_tasks[line]["group_id"] = group_id

    # 3. 更新 board 数据
    board["current_task"] = {
        "title": line,
        "intent": "",
        "start_git": board.get("last_git", "")
    }
    
    # 4. 保存快照
    snapshot["board"] = board
    save_snapshot(board, active_tasks)
    return board

def get_git_logs_data(last_hash: str) -> list:
    """获取 Git 日志（唯一的 git 调用口）"""
    return get_recent_logs(last_hash)

def execute_git_logic(last_hash: str, message: str = "") -> dict:
    """执行 Git 提交，并更新快照（唯一的 git 调用口）"""
    new_hash = commit_all(message or "auto commit")
    
    snapshot = get_latest_snapshot()
    board = snapshot.get("board", {})
    
    if "current_task" in board and board["current_task"]:
        board["current_task"]["mark_git"] = new_hash
        
    board["last_git"] = new_hash
    snapshot["board"] = board
    save_snapshot(board, snapshot.get("active_tasks", {}))
    
    new_logs = get_recent_logs(last_hash)
    return {"hash": new_hash, "logs": new_logs}
    
def update_task_state_logic(action: str, path: str, node: dict = None) -> dict:
    """调度状态机并落盘保存（唯一的任务状态调用口）"""
    from infra.support.state_light_logic import StateLightLogic
    
    snapshot = get_latest_snapshot()
    current_tasks = snapshot.get("active_tasks", {})
    
    # 调用纯逻辑状态机
    new_tasks = StateLightLogic.process_action(current_tasks, path, action, node)
    if new_tasks is None:
        raise ValueError("动作在当前状态下不被允许")
        
    board = snapshot.get("board", {})
    save_snapshot(board, new_tasks)
    return new_tasks
