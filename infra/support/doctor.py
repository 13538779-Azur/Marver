# -*- coding: utf-8 -*-
"""doctor.py —— 系统安全模式：只判连通

role: 系统安全模式：只判连通——入口声明、前后端端口、两个必答接口、前端首页
not_do: 不比对、不记账、不读基线（除 entry 一行展示）；不决定是否进 viteCheck
surface: doctor(save=False)；main(argv)；退出码 0/1；python -m infra.support.doctor [--save]
debt: 六项写死在 doctor() 里，不能配置；进程跑旧代码也只看到 200，分不出新旧

六项，全部 system 归口：入口声明 + 前后端端口 + 两个必答接口 + 前端首页。
全过 = 系统通了，之后才谈解析；不过 = 页面一定起不来。
不比对、不记账、不读基线（除 entry 一行展示）——页面正常时它必须安静。
退出码：0 = 全过；1 = 有不通

用法：
  python -m infra.support.doctor
  python -m infra.support.doctor --save    # 把 health 写回 runtime.json

连通过后要不要进 vite，由调用方（bash）决定，本文件不询问。
"""
from __future__ import annotations

import json
import os
import socket
import sys
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

_ROOT = Path(__file__).resolve().parents[2]
API_PORT = int(os.getenv("MARVER_API_PORT", "8899"))
WEB_PORT = int(os.getenv("MARVER_WEB_PORT", "5899"))
API_BASE = os.getenv("MARVER_API_BASE", "http://127.0.0.1:%d" % API_PORT)
TRACK_DIR = Path(os.getenv("MARVER_TRACK_DIR", _ROOT / "data" / "run_track"))
RUNTIME_FILE = TRACK_DIR / "runtime.json"

CHECKS = (
    ("entry", "system"),
    ("api.port", "system"),
    ("api.openapi", "system"),
    ("api.architect", "system"),
    ("web.port", "system"),
    ("web.page", "system"),
)
OWNER = dict(CHECKS)


def _port_open(port: int, host: str = "127.0.0.1", timeout: float = 0.8) -> bool:
    try:  # create_connection 自己解析 v4/v6
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except Exception:  # noqa: BLE001
        return False


def _port_open_any(port: int, timeout: float = 0.8) -> str:
    """Vite 可能只绑 ::1，浏览器走 localhost 也通。"""
    for host in ("127.0.0.1", "::1", "localhost"):
        if _port_open(port, host, timeout):
            return host
    return ""


def _http_json(url: str, timeout: float = 2.0) -> Any:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # noqa: BLE001
        return {"_err": str(e)}


def _http_text(url: str, timeout: float = 2.0) -> str:
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return r.read().decode("utf-8", "ignore")
    except Exception as e:  # noqa: BLE001
        return "ERR:%s" % e


def _entry() -> dict[str, Any]:
    if not RUNTIME_FILE.exists():
        return {}
    try:
        doc = json.loads(RUNTIME_FILE.read_text(encoding="utf-8"))
        return (doc.get("stable") or {}).get("entry") or {}
    except Exception:  # noqa: BLE001
        return {}


def doctor(save: bool = False) -> dict[str, Any]:
    rows: list[dict[str, Any]] = []

    def add(name: str, ok: bool, detail: str = "") -> None:
        rows.append({"check": name, "ok": bool(ok), "detail": detail,
                     "owner": OWNER.get(name, "system")})

    e = _entry()
    add("entry", bool(e), e.get("api_entry") or "not recorded")

    u = urlparse(API_BASE)
    host, port = u.hostname or "127.0.0.1", u.port or API_PORT
    up = _port_open(port, host)
    add("api.port", up, "%s:%s" % (host, port))

    oa = _http_json(API_BASE + "/openapi.json") if up else {"_err": "api down"}
    paths = sorted((oa.get("paths") or {}).keys()) if isinstance(oa, dict) else []
    oa_detail = ("%d paths" % len(paths)) if paths else str(oa.get("_err", ""))
    add("api.openapi", bool(paths), oa_detail)

    tree = _http_json(API_BASE + "/api/assets/architect") if up else {"_err": "api down"}
    ok_tree = isinstance(tree, dict) and tree.get("status") == "success"
    tree_detail = "GET /api/assets/architect" if ok_tree else str(tree.get("_err", "bad payload"))
    add("api.architect", ok_tree, tree_detail)

    whost = _port_open_any(WEB_PORT)
    add("web.port", bool(whost), "%s:%d" % (whost or "127.0.0.1", WEB_PORT))

    h = whost if ":" not in (whost or "") else "[%s]" % whost
    page = _http_text("http://%s:%d/" % (h or "localhost", WEB_PORT)) if whost else "ERR:web down"
    ok_page = ("<div" in page or "<script" in page) and not page.startswith("ERR:")
    add("web.page", ok_page, "index html" if ok_page else page[:60])

    bad = [r for r in rows if not r["ok"]]
    report = {"at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"), "pass": not bad,
              "n": len(rows), "fail": len(bad), "checks": rows}

    width = max(len(r["check"]) for r in rows)
    print("")
    for r in rows:
        print("  %s  %-*s  %-7s  %s" % ("✓" if r["ok"] else "✗", width,
                                       r["check"], r["owner"], r["detail"]))
    print("")
    print("  HEALTH: %s (%d/%d)" % ("PASS" if report["pass"] else "FAIL",
                                    len(rows) - len(bad), len(rows)))

    if save:
        TRACK_DIR.mkdir(parents=True, exist_ok=True)
        doc: dict[str, Any] = {}
        if RUNTIME_FILE.exists():
            try:
                doc = json.loads(RUNTIME_FILE.read_text(encoding="utf-8"))
            except Exception:  # noqa: BLE001
                doc = {}
        doc["health"] = report
        RUNTIME_FILE.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
        print("  已写入 runtime.json: health")

    return report


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    return 0 if doctor(save="--save" in argv)["pass"] else 1


if __name__ == "__main__":
    raise SystemExit(main())