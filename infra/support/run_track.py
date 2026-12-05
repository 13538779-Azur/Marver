# -*- coding: utf-8 -*-
"""infra/support/run_track.py —— 运行追踪（只写 log.log）

一份产物：data/run_track/log.log —— 全量时间流（io / step / api / frontend），按大小滚动。

对外三件事：
    boot()               进程装 trace / excepthook
    get_logger(name)     拿 logger，只写 log.log
    install(app)         FastAPI 请求中间件（只记边界，不做业务）

不另立事故台账：抛到边界的异常由 excepthook 写成一条 ERROR 行，
带 trace / 类型 / 消息 / 位置，跟请求日志在同一个时间流里。
"""
from __future__ import annotations

import atexit
import contextvars
import hashlib
import logging
import logging.handlers
import os
import re
import sys
import threading
import time
import traceback as _tb
from pathlib import Path

try:  # FastAPI 注解解析只查模块全局，不能放在 install() 里局部导入
    from fastapi import Request
except Exception:  # noqa: BLE001
    Request = None  # type: ignore[assignment]

_ROOT = Path(__file__).resolve().parents[2]
TRACK_DIR = Path(os.getenv("MARVER_TRACK_DIR", _ROOT / "data" / "run_track"))
LOG_FILE = TRACK_DIR / "log.log"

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


# ---------------------------------------------------------------- 异常边界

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


def _hook_excepthook() -> None:
    """未捕获异常写成一条 ERROR 行（进程顶的异常，含 python -m 直接跑）。"""
    prev = sys.excepthook

    def _hook(exc_type, exc, tb):
        try:
            frames = _tb.extract_tb(tb)
            frame = f"{Path(frames[-1].filename).name}:{frames[-1].name}" if frames else ""
            get_logger("boundary").error("%s: %s | at %s | %s",
                                         exc_type.__name__, exc, frame or "-", _argv_cmd())
        except Exception:  # noqa: BLE001
            pass
        prev(exc_type, exc, tb)

    sys.excepthook = _hook

    prev_t = threading.excepthook

    def _hook_t(args):
        try:
            name = args.exc_type.__name__ if args.exc_type else "ThreadError"
            get_logger("boundary").error("%s: %s | at thread | %s", name, args.exc_value, _argv_cmd())
        except Exception:  # noqa: BLE001
            pass
        prev_t(args)

    threading.excepthook = _hook_t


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


# ---------------------------------------------------------------- api

def install(app) -> None:
    """FastAPI：请求级日志。只记边界，不做业务。"""
    if Request is None:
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


boot()
