# -*- coding: utf-8 -*-
from fastapi import APIRouter
from infra.core import db
from infra.support import module_config_temp
from pathlib import Path
import json
import re
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP

router = APIRouter()

@router.get("/api/module_config/{module}/latest")
async def get_latest_config(module: str):
    try:
        r = db.query(
            "SELECT def_version, payload FROM module_config WHERE module = %s ORDER BY def_version DESC LIMIT 1",
            (module,), as_df=True
        )
        if r is None or r.empty:
            return {"status": "success", "def_version": None, "payload": None}
        
        payload_str = r.iloc[0]["payload"]
        # MySQL JSON 列返回可能已经是 dict，或者字符串
        payload = json.loads(payload_str) if isinstance(payload_str, str) else payload_str
        
        return {
            "status": "success", 
            "def_version": r.iloc[0]["def_version"], 
            "payload": payload
        }
    except Exception as e:
        return {"status": "error", "msg": str(e)}

@router.post("/api/module_config/{module}")
async def save_config(module: str, body: dict):
    try:
        payload = body.get("payload")
        if not payload:
            return {"status": "error", "msg": "缺失 payload"}

        # 针对 label_params 的业务逻辑：后端接管量能公式计算
        if module == "label_params" and "groups" in payload:
            dod_group = next((g for g in payload["groups"] if g["name"] == "turnover_dod"), None)
            ma5_group = next((g for g in payload["groups"] if g["name"] == "turnover_ma5"), None)
            
            if dod_group and ma5_group:
                for i, row in enumerate(dod_group["rows"]):
                    val = row.get("param_num")
                    if val is not None:
                        # 公式：Y = X * 5 / (4 + X)
                        try:
                            x = Decimal(str(val))
                            y = (x * Decimal(5)) / (Decimal(4) + x)
                            # 强制四舍五入 2 位小数
                            y_rounded = float(y.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))
                            if i < len(ma5_group["rows"]):
                                ma5_group["rows"][i]["param_num"] = y_rounded
                        except Exception:
                            pass
            
        now_str = datetime.now().strftime('%y%m%d_%H%M')
        def_version = f"{module}_{now_str}"
        
        # 【自动写入 label_mapping.py】如果是 label_params 且包含 labels
        if module == "label_params" and "labels" in payload:
            mapping_file = Path(__file__).parent.parent.parent / "factory" / "contracts" / "label_mapping.py"
            if mapping_file.exists():
                content = mapping_file.read_text(encoding="utf-8")
                new_entries = []
                for label in payload["labels"]:
                    k = label.get("key")
                    d = label.get("display_name")
                    if k and d:
                        # 如果文件里还不存在这个 key，则追加
                        if f'"{k}"' not in content:
                            new_entries.append(f'    "{k}": {{"display": "{d}"}},')
                
                if new_entries:
                    # 替换 LABEL_MAP 的最后一个右括号
                    inject_str = "\n".join(new_entries)
                    content = content.rstrip()
                    if content.endswith("}"):
                        content = content[:-1] + inject_str + "\n}"
                        mapping_file.write_text(content, encoding="utf-8")

        # 调用底层落盘（底层做 JSON 全量精度清洗）
        clean_payload = module_config_temp.save_module_config(
            module=module, 
            def_version=def_version, 
            payload=payload, 
            description=body.get("description", "手动保存")
        )
        
        # 将底层的 clean_payload 返回，前端直接用这个覆盖内存
        return {"status": "success", "def_version": def_version, "payload": clean_payload}
    except Exception as e:
        return {"status": "error", "msg": str(e)}