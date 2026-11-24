"""
patch_pool_api.py —— 股票池（group / fullmarket）的保存与读取

1) processing/store_local.py 追加 save_pool / load_pool / list_pools（落 data/runs/stock_input/）
2) infra/api/api_workflow.py 追加 POST/GET /api/stock_input/pool

跑法：cd /Users/Roni/Desktop/Marver && python3 patch_pool_api.py
"""
import py_compile
import shutil
from pathlib import Path

ROOT = Path(".")


def patch_store():
    p = ROOT / "processing/store_local.py"
    src = p.read_text(encoding="utf-8")
    if "def save_pool(" in src:
        print("store_local 已有 save_pool，跳过")
        return
    shutil.copyfile(p, p.with_name("store_local.py.bak_pool"))
    src += '''

# ═══ 股票池（group / fullmarket，singel 不落盘） ═══
def pool_path(name: str) -> str:
    return os.path.join(STOCK_DIR, f"{_safe_name(name)}.json")


def save_pool(name: str, codes: list[str]) -> dict:
    os.makedirs(STOCK_DIR, exist_ok=True)
    body = {
        "name": name,
        "updated_at": make_timestamp(),
        "codes": list(dict.fromkeys([c for c in codes if c])),
    }
    with open(pool_path(name), "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, indent=2)
    return body


def load_pool(name: str) -> dict | None:
    return _read(pool_path(name))


def list_pools() -> list[dict]:
    rows = []
    for p in sorted(glob.glob(os.path.join(STOCK_DIR, "*.json")), key=os.path.getmtime):
        body = _read(p) or {}
        rows.append({
            "name": body.get("name", os.path.basename(p)[:-5]),
            "updated_at": body.get("updated_at"),
            "count": len(body.get("codes") or []),
        })
    return rows
'''
    p.write_text(src, encoding="utf-8")
    print("store_local: 追加 save_pool / load_pool / list_pools")


def patch_api():
    p = ROOT / "infra/api/api_workflow.py"
    src = p.read_text(encoding="utf-8")
    if "/api/stock_input/pool" in src:
        print("api_workflow 已有 pool 路由，跳过")
        return
    shutil.copyfile(p, p.with_name("api_workflow.py.bak_pool"))

    anchor = '@router.post("/api/stock_input")'
    if anchor not in src:
        print("!! 未找到 /api/stock_input 路由，跳过")
        return

    block = '''class PoolRequest(BaseModel):
    name: str = "group"
    codes: List[str] = []


@router.post("/api/stock_input/pool")
async def save_pool_api(payload: PoolRequest):
    try:
        return {"status": "success", "data": store_local.save_pool(payload.name, payload.codes)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/stock_input/pool")
async def load_pool_api(name: str = "group"):
    try:
        return {"status": "success", "data": store_local.load_pool(name)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


'''
    src = src.replace(anchor, block + anchor, 1)
    p.write_text(src, encoding="utf-8")
    print("api_workflow: 追加 POST/GET /api/stock_input/pool")


patch_store()
patch_api()

for f in ("processing/store_local.py", "infra/api/api_workflow.py"):
    py_compile.compile(str(f), doraise=True)
print("py_compile 通过")
