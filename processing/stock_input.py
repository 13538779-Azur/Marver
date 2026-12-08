"""stock_input.py —— 股票池

role: 股票池的唯一读写入口：一行一只股票（code 为键，tag 支持同名多池）
not_do: 不直接碰文件（走 store_domains 的 load_records / save_records）、不做选股与行情
surface: list_stocks(tag=None)；add_stock(code, name, tag, note)；remove_stock(code, tag)
debt: import 别名仍写 store_local（实为 store_domains）；落盘路径写死在注释里，与 store 域易脱节
"""
from infra.support.domain import store_domains as store_local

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


def resolve_stock_input(mode: str, codes=None, filepath=None) -> dict:
    """single / group / full_market → {"mode", "codes"}；全市场代码走读表域。"""
    if mode == "full_market":
        from infra.support.domain import table_request
        return {"mode": "full_market", "codes": table_request.fetch_codes()}
    if mode == "single":
        if not codes or len(codes) != 1:
            raise ValueError("❌ single 模式必须且只能提供一个 code")
        return {"mode": "single", "codes": [str(codes[0]).strip()]}
    if mode == "group":
        if not codes and filepath:
            import os
            if not os.path.exists(filepath):
                raise FileNotFoundError(f"❌ 找不到股票池文件: {filepath}")
            with open(filepath, "r", encoding="utf-8") as fh:
                codes = [ln.strip() for ln in fh if ln.strip() and not ln.startswith("#")]
        if not codes:
            raise ValueError("❌ group 模式必须提供 codes 列表或有效 filepath")
        return {"mode": "group", "codes": [str(c).strip() for c in codes]}
    raise ValueError(f"❌ 未知的输入模式: {mode}")
