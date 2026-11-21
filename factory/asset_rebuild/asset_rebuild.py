# -*- coding: utf-8 -*-
"""asset_rebuild.py —— 资产扫描、重构快照读写、核心业务支撑"""
import ast
import glob
import json
import os
from datetime import datetime
from pathlib import Path
from infra.core.paths import BASE_DIR, REBUILD_DIR
from infra.support.time_utils import make_timestamp
# 👈 业务层唯一允许调用 core 的地方
from infra.support.git_executor import get_current_hash, get_recent_logs, commit_all

# ==================== 架构树与资产扫描 ====================
EXCLUDE_DIRS = {"venv", "__pycache__", ".git", "node_modules", "data", "dist", "build", ".vscode"}
ALLOWED_SUFFIXES = {".py", ".tsx", ".ts", ".js", ".json", ".yaml", ".yml", ".md", ".txt", ".rst"}

def _build_tree(directory: Path, root_path: Path) -> dict:
    node_name = directory.name if directory != root_path else root_path.name
    rel_path = str(directory.relative_to(root_path)).replace("\\", "/") if directory != root_path else "."
    node = {"name": node_name, "type": "directory", "path": rel_path, "children": []}
    try:
        for item in sorted(directory.iterdir(), key=lambda x: (not x.is_dir(), x.name)):
            if item.is_dir():
                if item.name in EXCLUDE_DIRS:
                    continue
                node["children"].append(_build_tree(item, root_path))
            else:
                if item.suffix.lower() in ALLOWED_SUFFIXES:
                    file_rel_path = str(item.relative_to(root_path)).replace("\\", "/")
                    node["children"].append({
                        "name": item.name, 
                        "type": "file",
                        "path": file_rel_path
                    })
    except PermissionError:
        pass
    return node

def get_architect_tree_data() -> dict:
    """生成并读取架构树数据"""
    root_path = Path(BASE_DIR)
    tree = _build_tree(root_path, root_path)
    target = os.path.join(REBUILD_DIR, "architect.json")
    with open(target, "w", encoding="utf-8") as f:
        json.dump(tree, f, ensure_ascii=False, indent=2)
    with open(target, "r", encoding="utf-8") as f:
        return json.load(f)

def _find_calc_root() -> Path:
    for p in Path(__file__).resolve().parents:
        cand = p / "calculators"
        if cand.is_dir():
            return cand
    raise RuntimeError("未找到 calculators/ 目录")

def scan_assets() -> list[dict]:
    root = _find_calc_root()
    result = []
    for py in sorted(root.rglob("*.py")):
        rel = py.relative_to(root)
        if len(rel.parts) < 2:
            continue
        category = rel.parts[0]
        try:
            tree = ast.parse(py.read_text(encoding="utf-8"))
        except SyntaxError:
            continue
        for node in tree.body:
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                result.append({
                    "category": category,
                    "file": str(rel),
                    "func": node.name,
                })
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

def execute_git_logic(last_hash: str) -> dict:
    """执行 Git 提交，并更新快照（唯一的 git 调用口）"""
    new_hash = commit_all("auto commit")
    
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
    from factory.asset_rebuild.state_light_logic import StateLightLogic
    
    snapshot = get_latest_snapshot()
    current_tasks = snapshot.get("active_tasks", {})
    
    # 调用纯逻辑状态机
    new_tasks = StateLightLogic.process_action(current_tasks, path, action, node)
    if new_tasks is None:
        raise ValueError("动作在当前状态下不被允许")
        
    board = snapshot.get("board", {})
    save_snapshot(board, new_tasks)
    return new_tasks