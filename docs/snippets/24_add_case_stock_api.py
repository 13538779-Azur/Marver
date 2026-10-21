### api_gateway.py 新增案例池 API

# ==========================================
# 案例池 API (case_stocks)
# ==========================================
class CaseStockRequest(BaseModel):
    code: str
    name: str
    tag: str = "default"
    note: str = ""

@app.post("/api/case_stocks")
async def add_case(payload: CaseStockRequest):
    """添加或更新案例股票"""
    from infrastructure.core import db_io
    try:
        db_io.add_case_stock(payload.code, payload.name, payload.tag, payload.note)
        return {"status": "success", "msg": "已加入案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.get("/api/case_stocks")
async def list_cases(tag: str = None):
    """获取案例池列表"""
    from infrastructure.core import db_io
    try:
        df = db_io.list_case_stocks(tag)
        if df is None:
            return {"status": "success", "data": []}
        return {"status": "success", "data": df.to_dict('records')}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.delete("/api/case_stocks/{code}")
async def remove_case(code: str, tag: str = "default"):
    """从案例池中移除股票"""
    from infrastructure.core import db_io
    try:
        db_io.remove_case_stock(code, tag)
        return {"status": "success", "msg": "已移出案例池"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

