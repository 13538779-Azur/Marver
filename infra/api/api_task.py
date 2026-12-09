# -*- coding: utf-8 -*-
"""api_task.py —— 交易日志域出口

role: 交易计划记录的按日读取、按 ts 覆盖/追加写入、跨天记录列表
not_do: 不解析条目语义、不做状态统计
surface: POST /api/trade/{date}；GET /api/trade/{date}；GET /api/trade/list
debt: 业务读写直接驻 api 层（按"不新增文件"约定）；记录身份即 ts（新建时间 HH:MM:SS）
"""
import json
import os

from fastapi import APIRouter, Body

from infra.core.store_local import TRADE_DIR, _ensure, _read_jsonl

router = APIRouter()


def _path(date: str) -> str:
    return os.path.join(TRADE_DIR, f"{date}.jsonl")


def _write_jsonl(path: str, rows: list) -> None:
    """整文件重写（先写临时文件再原子替换）"""
    _ensure(os.path.dirname(path))
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        for r in rows:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    os.replace(tmp, path)


def _normalize(r: dict) -> dict:
    """旧格式（text + statuses + notes）就地转成 lines[]，新格式原样返回"""
    if isinstance(r.get("lines"), list):
        return r
    rows = (r.get("text") or "").split("\n")
    title = rows[0] if rows else ""
    body = rows[1:]
    if body and body[-1] == "":
        body.pop()
    st = r.get("statuses") or {}
    nt = r.get("notes") or {}
    return {
        "ts": r.get("ts"),
        "kind": "plan",
        "title": title,
        "lines": [{"raw": x, "status": st.get(x, "idle"), "note": nt.get(x, "")} for x in body],
    }


def _plans(rows: list) -> list:
    """只取计划记录，按 ts 升序，旧格式归一化"""
    out = [_normalize(r) for r in rows if r.get("kind") == "plan"]
    return sorted(out, key=lambda r: r.get("ts") or "")


@router.get("/api/trade/list")
async def list_trade_plans():
    """跨天全部计划记录，按新建时间倒序（date + ts）"""
    try:
        _ensure(TRADE_DIR)
        out = []
        for name in os.listdir(TRADE_DIR):
            if not name.endswith(".jsonl"):
                continue
            date = name[:-6]
            for r in _plans(_read_jsonl(os.path.join(TRADE_DIR, name))):
                out.append({**r, "date": date})
        out.sort(key=lambda r: (r.get("date") or "", r.get("ts") or ""), reverse=True)
        return {"status": "success", "data": out}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/trade/{date}")
async def load_trade_day(date: str):
    try:
        return {"status": "success", "data": _plans(_read_jsonl(_path(date)))}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/trade/{date}")
async def save_trade_plan(date: str, row: dict = Body(...)):
    """同一 ts 覆盖，否则追加；返回当天全部计划（按 ts 升序）"""
    try:
        path = _path(date)
        rows = _read_jsonl(path)
        ts = row.get("ts")
        hit = False
        for i, r in enumerate(rows):
            if r.get("kind") == "plan" and r.get("ts") == ts:
                rows[i] = row
                hit = True
                break
        if not hit:
            rows.append(row)
        _write_jsonl(path, rows)
        return {"status": "success", "data": _plans(rows)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
