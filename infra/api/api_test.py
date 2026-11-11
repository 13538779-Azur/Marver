# -*- coding: utf-8 -*-
"""api_test.py —— 单函数测试输入接口"""
import os
from fastapi import APIRouter, Body
from infra.core.paths import DATA_DIR

router = APIRouter()


@router.post("/api/test/stock_list")
async def save_stock_list(payload: dict = Body(...)):
    """写入股票名单到 data/test/stock_list.txt"""
    try:
        mode = payload.get("mode")
        codes = payload.get("codes") or []

        if mode == "full_market":
            return {"status": "error", "msg": "full_market 不需要写文件"}

        if mode not in ("single", "group"):
            return {"status": "error", "msg": f"未知 mode: {mode}"}

        codes = [str(c).strip() for c in codes if str(c).strip()]
        if not codes:
            return {"status": "error", "msg": "codes 为空"}
        if mode == "single" and len(codes) != 1:
            return {"status": "error", "msg": "single 模式必须且只能提供一个 code"}

        test_dir = os.path.join(DATA_DIR, "test")
        os.makedirs(test_dir, exist_ok=True)
        path = os.path.join(test_dir, "stock_list.txt")
        with open(path, "w", encoding="utf-8") as f:
            f.write("\n".join(codes) + "\n")

        return {"status": "success", "path": path, "count": len(codes)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}
