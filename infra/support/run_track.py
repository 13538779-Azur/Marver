"""
infra/support/run_track.py —— 运行追踪的唯一实现（日志 / 台账 / 运行配置）。

三份产物，都在 data/run_track/ 下，不新增其他文件：
    log.log      全量时间流（io / step / api / frontend），按大小滚动
    error.jsonl  只收抛到边界的异常，append-only，按 sig 聚合
    runtime.json 正常运行的配置基线（stable + volatile + 上一版 stable）

对外四件事：
    boot()                    进程启动时装 trace、装 excepthook
    get_logger(name)          拿 logger
    step(name, **extra)       包一步执行（runner 用）
    io(kind, path, **extra)   包一次本地读写 / db 取数（store_local、read_source 用）
    install(app)              FastAPI 中间件 + /api/log 接前端动作

CLI（唯一入口）：
    python -m infra.support.run_track snapshot
    python -m infra.support.run_track diff
    python -m infra.support.run_track find float_share
    python -m infra.support.run_track top -n 10
    python -m infra.support.run_track add --action _base_assessment --type KeyError --msg float_share
    python -m infra.support.run_track fix <id> "缺列兜底已补"
    python -m infra.support.run_track run --action _base_assessment -- python -m processing.smoke
    pbpaste | python -m infra.support.run_track ingest --action _base_assessment

约束：
- add 只写 error.jsonl；log.log 只由程序写，禁止人工追加；runtime.json 只由 snapshot 生成。
- --action 一律写模块名（_base_assessment / api_workflow / processor），不写自然语言。
"""
from __future__ import annotations

import argparse
import atexit
import contextlib
import contextvars
import hashlib
import json
import logging
import logging.handlers
import os
import re
import shlex
import subprocess
import sys
import threading
import time
import traceback as _tb
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

try:  # FastAPI 注解解析只查模块全局，不能放在 install() 里局部导入
    from fastapi import APIRouter, Request
except Exception:  # noqa: BLE001 —— 未装 web 依赖时，日志 / 台账 / 快照仍可用
    APIRouter = None  # type: ignore[assignment]
    Request = None  # type: ignore[assignment]

_ROOT = Path(__file__).resolve().parents[2]
TRACK_DIR = Path(os.getenv("MARVER_TRACK_DIR", _ROOT / "data" / "run_track"))
LOG_FILE = TRACK_DIR / "log.log"
ERR_FILE = TRACK_DIR / "error.jsonl"
RUNTIME_FILE = TRACK_DIR / "runtime.json"

LEVEL = os.getenv("MARVER_TRACK_LEVEL", "INFO").upper()
_MAX_BYTES = 5 * 1024 * 1024
_BACKUPS = 3
_LOGGER_ROOT = "marver"
_LOG_PATHS = {"/openapi.json", "/docs", "/redoc", "/favicon.ico"}
_SLOW_MS = 500.0

# ---------------------------------------------------------------- trace

_TRACE: contextvars.ContextVar[str] = contextvars.ContextVar("marver_trace", default="")


def new_trace() -> str:
    """新开一条追踪链（一次请求 / 一次运行）。返回 8 位 id。"""
    tid = hashlib.sha1(f"{os.getpid()}-{time.time_ns()}".encode()).hexdigest()[:8]
    _TRACE.set(tid)
    return tid


def current_trace() -> str:
    return _TRACE.get() or "-"


# ---------------------------------------------------------------- logging

_booted = False


class _TraceFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.trace = current_trace()
        return True


def _configure_logging() -> None:
    TRACK_DIR.mkdir(parents=True, exist_ok=True)
    root = logging.getLogger(_LOGGER_ROOT)
    root.setLevel(LEVEL)
    root.propagate = False
    if root.handlers:
        return
    fmt = logging.Formatter("%(asctime)s | %(levelname)-5s | %(trace)s | %(name)-20s | %(message)s",
                            "%m%d %H:%M:%S")
    fh = logging.handlers.RotatingFileHandler(LOG_FILE, maxBytes=_MAX_BYTES,
                                              backupCount=_BACKUPS, encoding="utf-8")
    sh = logging.StreamHandler(sys.stdout)
    for h in (fh, sh):
        h.setLevel(LEVEL)
        h.setFormatter(fmt)
        h.addFilter(_TraceFilter())
        root.addHandler(h)


def get_logger(name: str) -> logging.Logger:
    boot()
    return logging.getLogger(f"{_LOGGER_ROOT}.{name}")


def _hook_excepthook() -> None:
    """未捕获异常自动入账（进程顶的异常，含 python -m 直接跑）。"""
    prev = sys.excepthook

    def _hook(exc_type, exc, tb):
        try:
            frames = _tb.extract_tb(tb)
            frame = f"{Path(frames[-1].filename).name}:{frames[-1].name}" if frames else ""
            record(channel="bash", action=_argv_action(), error_type=exc_type.__name__,
                   msg=str(exc), frame=frame, cmd=_argv_cmd())
        except Exception:  # noqa: BLE001
            pass
        prev(exc_type, exc, tb)

    sys.excepthook = _hook

    prev_t = threading.excepthook

    def _hook_t(args):
        try:
            record(channel="bash", action=_argv_action(),
                   error_type=(args.exc_type.__name__ if args.exc_type else "ThreadError"),
                   msg=str(args.exc_value), frame="thread", cmd=_argv_cmd())
        except Exception:  # noqa: BLE001
            pass
        prev_t(args)

    threading.excepthook = _hook_t


def _argv_action() -> str:
    argv = " ".join(sys.argv)
    m = re.search(r"-m\s+([\w\.]+)", argv)
    if m:
        return m.group(1).split(".")[-1]
    if "-c" in sys.argv:
        return "python-c"
    return Path(sys.argv[0]).stem if sys.argv and sys.argv[0] else "python"


def _argv_cmd() -> str:
    return " ".join([Path(sys.executable).name] + sys.argv)[:500]


def boot() -> None:
    """幂等初始化：trace + 日志 + 异常钩子。import 后第一次调用生效。"""
    global _booted
    if _booted:
        return
    _booted = True
    _configure_logging()
    if not _TRACE.get():
        _TRACE.set(f"{os.getpid():x}"[-8:].rjust(8, "0"))
    _hook_excepthook()
    atexit.register(_atexit_line)


def _atexit_line() -> None:
    try:
        get_logger("exit").debug("process exit trace=%s", current_trace())
    except Exception:  # noqa: BLE001
        pass


# ---------------------------------------------------------------- spans

@contextlib.contextmanager
def _span(name: str, **extra: Any):
    lg = get_logger("step")
    kv = " ".join(f"{k}={v}" for k, v in extra.items()) if extra else ""
    t0 = time.perf_counter()
    lg.info("→ %s %s", name, kv)
    try:
        yield
    except Exception as e:  # noqa: BLE001
        ms = (time.perf_counter() - t0) * 1000
        lg.error("✗ %s %.1fms %s: %s\n%s", name, ms, type(e).__name__, e, _tb.format_exc())
        record(channel="step", action=name, error_type=type(e).__name__, msg=str(e),
               frame=_frame_of(e), context=extra)
        raise
    else:
        ms = (time.perf_counter() - t0) * 1000
        lg.info("✓ %s %.1fms", name, ms)


def step(name: str, **extra: Any):
    """runner 包一步。"""
    return _span(name, **extra)


@contextlib.contextmanager
def io(kind: str, path: str = "", level: str = "info", **extra: Any):
    """本地读写 / db 取数的统一追踪点。

        with io("read", path=p, rows=len(df)):
        with io("db", code=code, table="daily"):
        with io("read", path=p, level="debug"):   # 批量读用 debug，避免刷屏
    """
    lg = get_logger("io")
    emit = getattr(lg, level if level in ("debug", "info", "warning") else "info")
    t0 = time.perf_counter()
    try:
        yield
    except Exception as e:  # noqa: BLE001
        ms = (time.perf_counter() - t0) * 1000
        lg.error("✗ io.%s %s %.1fms %s: %s", kind, path, ms, type(e).__name__, e)
        record(channel="io", action=f"io.{kind}", error_type=type(e).__name__,
               msg=str(e), frame=_frame_of(e),
               context={"path": path, **extra})
        raise
    else:
        ms = (time.perf_counter() - t0) * 1000
        kv = " ".join(f"{k}={v}" for k, v in extra.items())
        emit("io.%s %s %.1fms %s", kind, path or "-", ms, kv)


def _frame_of(exc: BaseException) -> str:
    tb = exc.__traceback__
    frames = _tb.extract_tb(tb) if tb else []
    if not frames:
        return ""
    f = frames[-1]
    return f"{Path(f.filename).name}:{f.name}"


# ---------------------------------------------------------------- incident

_HEX = re.compile(r"\b(0x)?[0-9a-fA-F]{6,}\b")
_NUM = re.compile(r"\b\d+\b")
_PATHRE = re.compile(r"(/[^\s:'\"]+)+")
_QUOTES = re.compile(r"['\"]")
_WS = re.compile(r"\s+")


def normalize(msg: str) -> str:
    s = _PATHRE.sub("<path>", str(msg or ""))
    s = _HEX.sub("<hex>", s)
    s = _NUM.sub("<n>", s)
    s = _QUOTES.sub("", s)  # 只去引号本身，保留键名/字段名（'float_share' -> float_share）
    return _WS.sub("", s)[:300]


def signature(error_type: str = "", msg: str = "", frame: str = "") -> str:
    """指纹只由「类型 + 归一化消息」决定。

    frame 不参与哈希：人工补账时往往不知道出错函数，参与会算出第二个 sig，
    同一个坑被拆成两条记录。frame 仍落库，检索时照样能按它找。
    """
    raw = f"{error_type}|{normalize(msg)}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:8].upper()


def _ensure_dirs() -> None:
    TRACK_DIR.mkdir(parents=True, exist_ok=True)
    for f in (LOG_FILE, ERR_FILE):
        if not f.exists():
            f.touch()


def record(channel: str, action: str, error_type: str = "", msg: str = "",
           frame: str = "", context: Optional[dict[str, Any]] = None, cmd: str = "") -> dict[str, Any]:
    """写一条异常到 error.jsonl（只写这一个文件）。"""
    _ensure_dirs()
    rec = {
        "id": f"{time.time_ns() // 1000:x}",
        "ts": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "trace": current_trace(),
        "channel": channel,
        "action": action,
        "error_type": error_type,
        "msg": (msg or "")[:500],
        "frame": frame,
        "sig": signature(error_type, msg, frame),
        "cmd": cmd[:500],
        "context": context or {},
        "state": "open",
    }
    with ERR_FILE.open("a", encoding="utf-8") as f:
        f.write(json.dumps(rec, ensure_ascii=False) + "\n")
    return rec


def _load_errs() -> list[dict[str, Any]]:
    _ensure_dirs()
    rows: list[dict[str, Any]] = []
    with ERR_FILE.open("r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return rows


def _show(rec: dict[str, Any]) -> str:
    ctx = " ".join(f"{k}={v}" for k, v in (rec.get("context") or {}).items())
    lines = [f"[{rec['ts']}] {rec['sig']} trace={rec.get('trace', '-')} {rec['channel']}/{rec['action']}",
             f"    {rec['error_type']}: {rec['msg']}"]
    if rec.get("frame"):
        lines.append(f"    at {rec['frame']}")
    if ctx:
        lines.append(f"    ctx {ctx}")
    if rec.get("cmd"):
        lines.append(f"    cmd {rec['cmd']}")
    lines.append(f"    id={rec['id']} state={rec.get('state')}")
    return "\n".join(lines)


def find(keyword: str, limit: int = 20, open_only: bool = False) -> list[dict[str, Any]]:
    kw = (keyword or "").lower()
    rows = [r for r in _load_errs()
            if not (open_only and r.get("state") == "fixed")
            and kw in json.dumps(r, ensure_ascii=False).lower()]
    return rows[-limit:]


def recent(limit: int = 10, channel: str = "") -> list[dict[str, Any]]:
    rows = _load_errs()
    if channel:
        rows = [r for r in rows if r.get("channel") == channel]
    return rows[-limit:]


def top(limit: int = 10) -> list[tuple[str, int, str]]:
    cnt: dict[str, int] = {}
    last: dict[str, dict[str, Any]] = {}
    for r in _load_errs():
        sig = r.get("sig", "")
        cnt[sig] = cnt.get(sig, 0) + 1
        last[sig] = r
    ranked = sorted(cnt.items(), key=lambda kv: kv[1], reverse=True)[:limit]
    return [(s, n, f"{last[s]['error_type']}: {last[s]['msg'][:100]}") for s, n in ranked]


def mark_fixed(incident_id: str, note: str) -> dict[str, Any]:
    return record(channel="bash", action=f"fix:{incident_id}", error_type="FIXED",
                  msg=note, context={"incident_id": incident_id})


# ---------------------------------------------------------------- snapshot

_RUNTIME_RE = re.compile(r'path:\s*["\']([^"\']+)["\']')
_ROUTER_RE = re.compile(r"@router\.(get|post|put|delete|patch)\(\s*[\"']([^\"']+)[\"']")


def _git() -> dict[str, Any]:
    def run(*args: str) -> str:
        try:
            return subprocess.run(["git", *args], cwd=_ROOT, capture_output=True,
                                  text=True, timeout=5).stdout.strip()
        except Exception:  # noqa: BLE001
            return ""
    status = run("status", "--porcelain")
    return {"head": run("rev-parse", "--short", "HEAD"),
            "branch": run("rev-parse", "--abbrev-ref", "HEAD"),
            "dirty_files": len([l for l in status.splitlines() if l.strip()])}


def _routes() -> dict[str, Any]:
    out: dict[str, Any] = {"backend": {}, "frontend": []}
    api_dir = _ROOT / "infra" / "api"
    if api_dir.exists():
        for py in sorted(api_dir.glob("api_*.py")):
            try:
                text = py.read_text(encoding="utf-8")
            except OSError:
                continue
            eps = [f"{m.group(1).upper()} {m.group(2)}" for m in _ROUTER_RE.finditer(text)]
            if eps:
                out["backend"][py.stem] = eps
    rtx = _ROOT / "frontend" / "main" / "router.tsx"
    if rtx.exists():
        try:
            out["frontend"] = _RUNTIME_RE.findall(rtx.read_text(encoding="utf-8"))
        except OSError:
            pass
    return out


def _registry() -> dict[str, Any]:
    try:
        from infra.contracts.registry import build  # 延迟导入，避免循环
        nodes = build().get("nodes", [])
        is_node = [n for n in nodes if n.get("is_node")]
        return {"nodes": len(is_node), "functions": len(nodes) - len(is_node), "total": len(nodes)}
    except Exception as e:  # noqa: BLE001
        return {"error": f"{type(e).__name__}: {e}"}


_STR_RE = re.compile(r'"(?:[^"\\]|\\.)*"|\'(?:[^\'\\]|\\.)*\'', re.S)
_FROM_RE = re.compile(r"\bFROM\s+`?([A-Za-z_]\w*)")


def _tables() -> list[str]:
    """从 processing 的 SQL 字符串里抽表名（只在引号内匹配大写 FROM，避开 import 语句）。"""
    names: set[str] = set()
    for py in (_ROOT / "processing").glob("*.py"):
        try:
            text = py.read_text(encoding="utf-8")
        except OSError:
            continue
        for lit in _STR_RE.findall(text):
            names.update(_FROM_RE.findall(lit))
    return sorted(names)


def _entry() -> dict[str, Any]:
    """系统怎么起来：入口、端口、追踪目录。"""
    return {
        "api_entry": "python -m infra.api.api_server",
        "api_port": 8899,
        "frontend": "cd frontend && npm run dev",
        "typecheck": "cd frontend && ./node_modules/.bin/tsc --noEmit",
        "track_dir": str(TRACK_DIR.relative_to(_ROOT)) if str(TRACK_DIR).startswith(str(_ROOT)) else str(TRACK_DIR),
        "level": LEVEL,
    }


def _data_dirs() -> dict[str, Any]:
    out: dict[str, Any] = {}
    runs = _ROOT / "data" / "runs"
    if runs.exists():
        for d in sorted(runs.iterdir()):
            if d.is_dir():
                files = list(d.glob("*.json"))
                newest = max((f.stat().st_mtime for f in files), default=0)
                out[d.name] = {"files": len(files),
                               "latest": datetime.fromtimestamp(newest).strftime("%m%d_%H%M") if newest else ""}
    return out


RUNS_DIR = Path(os.getenv("MARVER_RUNS_DIR", _ROOT / "data" / "runs"))
PARAMS_FILE = RUNS_DIR / "workflow" / "params_config.json"


def params_config(write: bool = True) -> dict[str, Any]:
    """把 params 表（enabled=1）导成 runs/workflow/params_config.json：group -> {key: value}。

    params 表的组名 = 算子文件 stem，与图纸节点一一对应，所以这份参数快照
    跟着图纸一起放 runs/workflow/，而不是放 run_track/。
    """
    from infra.core import db  # 延迟导入：CLI 其他子命令不需要数据库

    rows = db.query("SELECT group_name, `key`, param_json FROM params WHERE enabled = 1")
    groups: dict[str, dict[str, Any]] = {}
    for r in rows:
        g = str(r.get("group_name") or "")
        k = str(r.get("key") or "")
        raw = r.get("param_json")
        try:
            val = json.loads(raw) if isinstance(raw, str) else raw
        except Exception:  # noqa: BLE001
            val = raw
        if g and k:
            groups.setdefault(g, {})[k] = val
    doc = {"at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
           "groups": groups, "count": sum(len(v) for v in groups.values())}
    if write:
        PARAMS_FILE.parent.mkdir(parents=True, exist_ok=True)
        PARAMS_FILE.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    return doc


def _params_summary() -> dict[str, Any]:
    """runtime.json 里只放参数摘要（组名 -> 键数），明细看 params_config.json。"""
    if not PARAMS_FILE.exists():
        return {}
    try:
        doc = json.loads(PARAMS_FILE.read_text(encoding="utf-8"))
        return {g: len(v or {}) for g, v in (doc.get("groups") or {}).items()}
    except Exception:  # noqa: BLE001
        return {}


def snapshot(write: bool = True) -> dict[str, Any]:
    """生成 runtime.json：stable（可比对）+ volatile（每次不同，diff 时忽略）。"""
    _ensure_dirs()
    stable = {
        "python": sys.version.split()[0],
        "git": _git(),
        "entry": _entry(),
        "tables": _tables(),
        "routes": _routes(),
        "registry": _registry(),
        "params": _params_summary(),
        "data": _data_dirs(),
    }
    volatile = {"at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "pid": os.getpid()}
    doc: dict[str, Any] = {"stable": stable, "volatile": volatile,
                           "sig": hashlib.sha1(json.dumps(stable, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:8].upper()}
    if write:
        prev = None
        if RUNTIME_FILE.exists():
            try:
                prev = json.loads(RUNTIME_FILE.read_text(encoding="utf-8")).get("stable")
            except Exception:  # noqa: BLE001
                prev = None
        doc["prev_stable"] = prev
        doc["prev_at"] = (json.loads(RUNTIME_FILE.read_text(encoding="utf-8")).get("volatile", {}).get("at")
                          if RUNTIME_FILE.exists() else None)
        RUNTIME_FILE.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    return doc


def _walk_diff(a: Any, b: Any, prefix: str = "") -> list[str]:
    lines: list[str] = []
    if type(a) is not type(b) or not isinstance(a, (dict, list)):
        if a != b:
            lines.append(f"{prefix or '-'}: {a!r} -> {b!r}")
        return lines
    if isinstance(a, dict):
        for k in sorted(set(a) | set(b)):
            if k not in a:
                lines.append(f"{prefix}.{k}: (新增) {b[k]!r}")
            elif k not in b:
                lines.append(f"{prefix}.{k}: (消失) {a[k]!r}")
            else:
                lines += _walk_diff(a[k], b[k], f"{prefix}.{k}")
    else:
        sa, sb = json.dumps(a, ensure_ascii=False), json.dumps(b, ensure_ascii=False)
        if sa != sb:
            lines.append(f"{prefix}: {sa[:120]} -> {sb[:120]}")
    return lines


def diff(write_current: bool = True) -> list[str]:
    """拿 runtime.json 的 prev_stable 与当前 stable 比对。"""
    if not RUNTIME_FILE.exists():
        return ["runtime.json 不存在，先跑 snapshot"]
    old = json.loads(RUNTIME_FILE.read_text(encoding="utf-8"))
    prev = old.get("prev_stable")
    if not prev:
        return ["无上一版基线，先跑两次 snapshot"]
    cur = snapshot(write=False)["stable"]
    lines = _walk_diff(prev, cur, "")
    if write_current:
        snapshot(write=True)
    return lines or ["与上一版一致"]


# ---------------------------------------------------------------- api

def install(app) -> None:
    """FastAPI：请求级日志 + /api/log 接前端动作。只记边界，不做业务。"""
    if APIRouter is None:
        raise RuntimeError("install() 需要 fastapi，未安装")

    log = get_logger("api")

    @app.middleware("http")
    async def _mw(request: Request, call_next):
        path = request.url.path
        if path in _LOG_PATHS:
            return await call_next(request)
        method, t0 = request.method, time.perf_counter()
        log.info("→ %s %s", method, path)
        try:
            resp = await call_next(request)
        except Exception as e:  # noqa: BLE001
            ms = (time.perf_counter() - t0) * 1000
            log.error("✗ %s %s 500 %.1fms %s: %s", method, path, ms, type(e).__name__, e)
            record(channel="api", action=f"{method} {path}", error_type=type(e).__name__,
                   msg=str(e), frame=_frame_of(e))
            raise
        ms = (time.perf_counter() - t0) * 1000
        code = resp.status_code
        if code >= 500:
            log.error("✗ %s %s %s %.1fms", method, path, code, ms)
        elif code >= 400:
            log.warning("! %s %s %s %.1fms", method, path, code, ms)
        elif ms > _SLOW_MS:
            log.warning("⏱ %s %s %s %.1fms (slow)", method, path, code, ms)
        else:
            log.info("✓ %s %s %s %.1fms", method, path, code, ms)
        return resp

    router = APIRouter()

    @router.post("/api/log")
    async def _action_log(request: Request) -> dict[str, str]:
        # 不用 pydantic 模型：局部定义的模型会让 FastAPI 误判成 query 参数（422）
        try:
            body = await request.json()
        except Exception:  # noqa: BLE001
            body = {}
        action = str((body or {}).get("action") or "")
        detail = (body or {}).get("detail") or {}
        try:
            get_logger("action").info("%s %s", action, detail)
            if action.startswith("api.") or action.endswith(".error"):
                record(channel="frontend", action=action,
                       error_type=str(detail.get("msg", "")),
                       msg=json.dumps(detail, ensure_ascii=False),
                       frame=str(detail.get("path", "")))
        except Exception:  # noqa: BLE001
            pass
        return {"status": "ok"}

    app.include_router(router)


# ---------------------------------------------------------------- 解析 / CLI

_TB_FRAME = re.compile(r'File "([^"]+)", line (\d+), in ([^\n]+)')
_TB_LAST = re.compile(r"^([A-Za-z_][\w.]*(?:Error|Exception|Interrupt)): (.+)$", re.M)


def parse_traceback(text: str) -> tuple[str, str, str]:
    """从 traceback 文本抽 (error_type, msg, frame=文件:函数)。"""
    err_type, err_msg = "", ""
    m = _TB_LAST.findall(text or "")
    if m:
        err_type, err_msg = m[-1][0].split(".")[-1], m[-1][1].strip()
    frames = _TB_FRAME.findall(text or "")
    frame = f"{Path(frames[-1][0]).name}:{frames[-1][2]}" if frames else ""
    if not err_type:
        tail = [l for l in (text or "").strip().splitlines() if l.strip()][-1:]
        err_msg = tail[0][:300] if tail else ""
    return err_type, err_msg, frame


def _kv(items: Optional[list[str]]) -> dict[str, str]:
    return dict(i.split("=", 1) for i in (items or []) if "=" in i)


def main(argv: Optional[list[str]] = None) -> int:
    ap = argparse.ArgumentParser(prog="run_track", description="Marver 运行追踪")
    sub = ap.add_subparsers(dest="op", required=True)

    p_snap = sub.add_parser("snapshot", help="生成 data/run_track/runtime.json")
    p_snap.set_defaults(func=lambda a: print(json.dumps(snapshot(), ensure_ascii=False, indent=2)[:2000]) or 0)

    p_diff = sub.add_parser("diff", help="与上一版基线比对")
    p_diff.set_defaults(func=lambda a: [print(l) for l in diff()] and 0)

    p_params = sub.add_parser("params", help="导出 params 表为 data/run_track/params_config.json")
    p_params.set_defaults(func=lambda a: _do_params())

    p_add = sub.add_parser("add", help="人工补一条异常（只写 error.jsonl）")
    p_add.add_argument("--channel", default="bash", choices=["bash", "api", "frontend", "runner", "step", "io"])
    p_add.add_argument("--action", required=True)
    p_add.add_argument("--type", default="")
    p_add.add_argument("--msg", default="")
    p_add.add_argument("--frame", default="")
    p_add.add_argument("--cmd", default="")
    p_add.add_argument("--ctx", action="append", metavar="k=v")
    p_add.set_defaults(func=lambda a: print(f"recorded sig={record(a.channel, a.action, a.type, a.msg, a.frame, _kv(a.ctx), a.cmd)['sig']}") or 0)

    p_find = sub.add_parser("find", help="关键词检索 error.jsonl")
    p_find.add_argument("keyword")
    p_find.add_argument("-n", type=int, default=20)
    p_find.add_argument("--open-only", action="store_true")
    p_find.set_defaults(func=lambda a: _do_find(a))

    p_rec = sub.add_parser("recent", help="最近 N 条")
    p_rec.add_argument("-n", type=int, default=10)
    p_rec.add_argument("--channel", default="")
    p_rec.set_defaults(func=lambda a: [print(_show(r)) for r in recent(a.n, a.channel)] and 0)

    p_top = sub.add_parser("top", help="高频指纹排行")
    p_top.add_argument("-n", type=int, default=10)
    p_top.set_defaults(func=lambda a: [print(f"{s}  x{n}  {sample}") for s, n, sample in top(a.n)] and 0)

    p_fix = sub.add_parser("fix", help="标记已修")
    p_fix.add_argument("id")
    p_fix.add_argument("note")
    p_fix.set_defaults(func=lambda a: print(f"fix recorded -> {a.id}") or 0)

    p_run = sub.add_parser("run", help="执行命令，失败自动入账")
    p_run.add_argument("--action", default="")
    p_run.add_argument("--ctx", action="append", metavar="k=v")
    p_run.add_argument("command", nargs=argparse.REMAINDER)
    p_run.set_defaults(func=lambda a: _do_run(a))

    p_ing = sub.add_parser("ingest", help="从 stdin/文件解析 traceback 入账")
    p_ing.add_argument("--action", required=True)
    p_ing.add_argument("--file", default="")
    p_ing.add_argument("--ctx", action="append", metavar="k=v")
    p_ing.set_defaults(func=lambda a: _do_ingest(a))

    args = ap.parse_args(argv)
    return args.func(args) or 0


def _do_params() -> int:
    try:
        doc = params_config(write=True)
    except Exception as e:  # noqa: BLE001
        print(f"导出失败 {type(e).__name__}: {e}")
        return 1
    print(f"已写入 {PARAMS_FILE}：{len(doc['groups'])} 组 / {doc['count']} 个键")
    for g, kv in doc["groups"].items():
        print(f"  {g}: {len(kv)}")
    return 0


def _do_find(a) -> int:
    rows = find(a.keyword, a.n, a.open_only)
    if not rows:
        print(f"未找到：{a.keyword}")
        return 1
    for r in rows:
        print(_show(r))
    return 0


def _q(arg: str) -> str:
    """日志里的命令要能读：含空格的参数用双引号包，保持用户原样。"""
    if not arg or re.fullmatch(r"[\w\-./=:@+%^,]+", arg):
        return arg
    return '"' + arg.replace('"', r'\"') + '"'


def _display(argv: list[str]) -> str:
    return " ".join(_q(a) for a in argv)


def _do_run(a) -> int:
    argv = list(a.command)
    if argv and argv[0] == "--":
        argv = argv[1:]
    shown = _display(argv)
    print(f"$ {shown}", flush=True)
    # 只有真正的 shell 控制符才交给 sh；括号/引号交给 argv，避免 -c "..." 被二次转义
    meta = bool(re.search(r"[|&;<>$`*?\[\]]", " ".join(argv)))
    if meta:
        proc = subprocess.run(shlex.join(argv), shell=True, capture_output=True, text=True)
    else:
        proc = subprocess.run(argv, capture_output=True, text=True)
    sys.stdout.write(proc.stdout)
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr)
        et, msg, frame = parse_traceback(proc.stderr)
        rec = record("bash", a.action or shown[:80], et or f"ExitCode{proc.returncode}",
                     msg or f"退出码 {proc.returncode}", frame, _kv(a.ctx), shown)
        print(f"\n[run_track] 已记录 sig={rec['sig']} id={rec['id']}")
    return proc.returncode


def _do_ingest(a) -> int:
    text = Path(a.file).read_text(encoding="utf-8") if a.file else sys.stdin.read()
    et, msg, frame = parse_traceback(text)
    rec = record("bash", a.action, et, msg, frame, _kv(a.ctx), "ingest")
    print(f"已记录 sig={rec['sig']} id={rec['id']} {et}: {msg[:80]}")
    return 0


boot()

if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
