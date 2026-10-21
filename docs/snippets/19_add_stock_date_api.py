### api_gateway.py 新增接口

@app.get("/api/stock_name/{code}")
async def get_stock_name(code: str):
    """根据股票代码获取名称"""
    from infrastructure.core import db_io
    try:
        res = db_io.query("SELECT name FROM User_base WHERE code = %s LIMIT 1", (code,))
        if res:
            return {"status": "success", "name": res[0][0]}
        return {"status": "error", "msg": "未找到股票"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.get("/api/latest_date")
async def get_latest_date():
    """获取 User_daily 中最新的一天交易日"""
    from infrastructure.core import db_io
    try:
        res = db_io.query("SELECT MAX(日期) FROM User_daily")
        if res and res[0][0]:
            return {"status": "success", "date": str(res[0][0])}
        return {"status": "error", "msg": "数据库为空"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

