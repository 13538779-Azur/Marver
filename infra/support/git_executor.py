# -*- coding: utf-8 -*-
"""git_executor.py —— git 命令的唯一实现

role: git 命令的唯一实现：执行命令、取当前 hash、最近提交、工作区改动、全量提交
not_do: 不做业务判断、不写快照、不碰看板（快照属已退场的看板体系）
surface: run_git；get_current_hash；get_recent_logs；commit_all；get_worktree_diff
debt: run_git 统一 strip()，多行输出的缩进被吃，状态行要靠 line[2:].lstrip() 补位
"""
import subprocess
from infra.core.paths import BASE_DIR

def run_git(args: list[str]) -> str:
    """在项目根目录执行 git 命令，返回 stdout 字符串"""
    try:
        result = subprocess.run(
            ["git"] + args,
            cwd=BASE_DIR,
            check=True,
            text=True,
            capture_output=True
        )
        return result.stdout.strip()
    except subprocess.CalledProcessError as e:
        raise RuntimeError(f"Git 执行失败: {e.stderr.strip() or e.stdout.strip()}")

def get_current_hash() -> str:
    """获取当前 HEAD 的短 hash"""
    try:
        return run_git(["rev-parse", "--short", "HEAD"])
    except RuntimeError:
        return ""

def get_recent_logs(last_hash: str = "", limit: int = 20) -> list[dict]:
    """获取 git 记录。如果传了 last_hash，则只拉取比它更新的增量记录。"""
    try:
        args = ["log", "--pretty=format:%h|%cd|%s", "--date=format:%Y-%m-%d %H:%M"]
        if last_hash:
            args.append(f"{last_hash}..HEAD")
        else:
            args.append(f"-n {limit}")
            
        output = run_git(args)
        if not output:
            return []
        
        logs = []
        for line in output.split("\n"):
            parts = line.split("|", 2)
            if len(parts) == 3:
                commit_hash = parts[0]
                time_str = parts[1]
                message = parts[2]
                
                stats_output = run_git(["show", "--numstat", "--format=", commit_hash])
                files_changed = 0
                insertions = 0
                deletions = 0
                files = []
                
                if stats_output:
                    for stat_line in stats_output.strip().split("\n"):
                        if not stat_line.strip():
                            continue
                        stat_parts = stat_line.split("\t")
                        if len(stat_parts) == 3:
                            ins, dels, fpath = stat_parts
                            files_changed += 1
                            if ins != "-":
                                insertions += int(ins)
                            if dels != "-":
                                deletions += int(dels)
                            files.append(fpath)
                            
                logs.append({
                    "hash": commit_hash,
                    "time": time_str,
                    "message": message,
                    "stats": {
                        "files_changed": files_changed,
                        "insertions": insertions,
                        "deletions": deletions
                    },
                    "files": files
                })
        return logs
    except RuntimeError:
        return []

def get_worktree_diff() -> list[dict]:
    """工作区相对 HEAD 的改动清单：path / status / insertions / deletions / patch（未跟踪只报状态）。"""
    rows: dict = {}

    try:
        for line in run_git(["status", "--porcelain"]).splitlines():
            if not line.strip():
                continue
            code = line[:2].strip() or "M"
            path = line[2:].lstrip().split(" -> ")[-1].strip()
            if path:
                rows[path] = {"path": path, "status": code,
                              "insertions": 0, "deletions": 0, "patch": ""}
    except RuntimeError:
        return []

    try:
        numstat = run_git(["diff", "HEAD", "--numstat"])
    except RuntimeError:
        numstat = ""
    for line in numstat.splitlines():
        parts = line.split("\t")
        if len(parts) < 3:
            continue
        a, d, path = parts[0], parts[1], parts[2]
        row = rows.setdefault(path, {"path": path, "status": "M",
                                     "insertions": 0, "deletions": 0, "patch": ""})
        row["insertions"] = int(a) if a.isdigit() else 0
        row["deletions"] = int(d) if d.isdigit() else 0

    try:
        patch = run_git(["diff", "HEAD"])
    except RuntimeError:
        patch = ""
    current = None
    for line in patch.splitlines():
        if line.startswith("diff --git "):
            p = line[len("diff --git a/"):].split(" b/")[0].strip()
            current = rows.setdefault(p, {"path": p, "status": "M",
                                          "insertions": 0, "deletions": 0, "patch": ""})
            current["patch"] = ""
        elif current is not None:
            current["patch"] += line + "\n"

    return sorted(rows.values(), key=lambda r: r["path"])


def commit_all(message: str) -> str:
    """执行 git add -A 和 git commit，返回新的 commit hash"""
    run_git(["add", "-A"])
    try:
        run_git(["commit", "-m", message])
    except RuntimeError:
        pass # 没有改动时不报错
    return get_current_hash()