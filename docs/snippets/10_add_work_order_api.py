### api_gateway.py 新增的工单 API

@app.get("/api/work_orders")
async def get_work_orders():
    """获取所有本地保存的工作单列表"""
    try:
        from Strategies.work_orders import list_work_orders
        return {"status": "success", "data": list_work_orders()}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@app.post("/api/work_orders")
async def save_work_order(payload: dict):
    """保存前端提交的工作单"""
    try:
        from Strategies.work_orders import save_work_order
        name = payload.get("order_name", "").strip()
        if not name:
            return {"status": "error", "msg": "工作单名称不能为空"}
        
        # 直接保存整个 payload
        save_work_order(name, payload)
        return {"status": "success", "msg": "保存成功"}
    except Exception as e:
        return {"status": "error", "msg": str(e)}

