# -*- coding: utf-8 -*-
"""api_task.py —— 交易日志域出口

role: 交易日计划/复盘的追加写入、按日读取、历史日期列表
not_do: 不解析条目语义、不做状态统计
surface: POST /api/trade/{date}；GET /api/trade/{date}；GET /api/trade/list
debt: 业务读写直接驻 api 层（按"不新增文件"约定）；原 task-board 看板端点随看板退场
"""
import os

from fastapi import APIRouter, Body

from infra.core.store_local import TRADE_DIR, _append_jsonl, _ensure, _read_jsonl

router = APIRouter()


def _path(date: str) -> str:
    return os.path.join(TRADE_DIR, f"{date}.jsonl")


@router.get("/api/trade/list")
async def list_trade_days():
    try:
        _ensure(TRADE_DIR)
        out = []
        for name in sorted(os.listdir(TRADE_DIR), reverse=True):
            if not name.endswith(".jsonl"):
                continue
            rows = _read_jsonl(os.path.join(TRADE_DIR, name))
            out.append(
                {
                    "date": name[:-6],
                    "count": len(rows),
                    "last_ts": rows[-1].get("ts") if rows else None,
                }
            )
        return {"status": "success", "data": out}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/trade/{date}")
async def load_trade_day(date: str):
    try:
        return {"status": "success", "data": _read_jsonl(_path(date))}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/trade/{date}")
async def append_trade_row(date: str, row: dict = Body(...)):
    try:
        _append_jsonl(_path(date), row)
        return {"status": "success", "data": _read_jsonl(_path(date))}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
