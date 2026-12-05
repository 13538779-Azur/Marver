"""股票池（stock_input）。

唯一入池/出池/查询入口；读写全部经 store_local，不直接碰文件。
记录落 data/records/stock_input.json，一行一只股票（code 为键，tag 支持同名多池）。
"""
from infra.support.tools import store_domains as store_local

NAME = "pool"


def _load() -> list[dict]:
    return store_local.load_records(NAME) or []


def _save(rows: list[dict]) -> None:
    store_local.save_records(NAME, rows)


def list_stocks(tag: str | None = None) -> list[dict]:
    """按 tag 过滤；tag 为 None 返回全部。"""
    rows = _load()
    return [r for r in rows if r.get("tag", "default") == tag] if tag else rows


def add_stock(code: str, name: str, tag: str = "default", note: str = "") -> dict:
    rows = _load()
    for r in rows:
        if r["code"] == code and r.get("tag", "default") == tag:
            return {"ok": False, "reason": "exists", "row": r}
    row = {"code": code, "name": name, "tag": tag, "note": note}
    rows.append(row)
    _save(rows)
    return {"ok": True, "row": row}


def remove_stock(code: str, tag: str = "default") -> dict:
    rows = _load()
    keep = [r for r in rows
            if not (r["code"] == code and r.get("tag", "default") == tag)]
    if len(keep) == len(rows):
        return {"ok": False, "reason": "not_found"}
    _save(keep)
    return {"ok": True, "removed": len(rows) - len(keep)}
