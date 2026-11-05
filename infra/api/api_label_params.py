# -*- coding: utf-8 -*-
"""api_label_params.py —— 标签参数读写 API"""
import json
from datetime import datetime

from fastapi import APIRouter

from Infra.core import db

router = APIRouter()


def _row_to_dict(row):
    rule = row["rule"]
    if isinstance(rule, str):
        rule = json.loads(rule)
    return {
        "key": row["key"],
        "group_name": row["group_name"],
        "kind": row["kind"],
        "cmp": row["cmp"],
        "display_name": row["display_name"],
        "rule": rule,
        "semantic_key": row["semantic_key"],
        "param_num": float(row["param_num"]) if row["param_num"] is not None else None,
        "param_str": row["param_str"],
        "enabled": int(row["enabled"]),
    }


@router.get("/api/label_params/latest")
async def get_latest():
    try:
        r = db.query("SELECT MAX(def_version) AS v FROM params", as_df=True)
        if r is None or r.empty or r.iloc[0]["v"] is None:
            return {"status": "success", "def_version": None, "rows": []}
        return await get_by_version(r.iloc[0]["v"])
    except Exception as e:
        return {"status": "error", "msg": str(e)}


# api_label_params.py 里的 get_by_version 修改如下
@router.get("/api/label_params/{def_version}")
async def get_by_version(def_version: str):
    try:
        rows = db.query(
            "SELECT `key`, group_name, kind, cmp, display_name, rule, semantic_key, "
            "param_num, param_str, enabled "
            "FROM params WHERE def_version = %s ORDER BY group_name, id",
            (def_version,), as_df=True,
        )
        
        # 按 group_name 分组
        groups = {}
        for _, row in rows.iterrows():
            g_name = row["group_name"]
            if g_name not in groups:
                groups[g_name] = {
                    "name": g_name,
                    "kind": row["kind"],
                    "rows": []
                }
            groups[g_name]["rows"].append({
                "key": row["key"],
                "display_name": row["display_name"],
                "param_num": float(row["param_num"]) if row["param_num"] is not None else None,
                "enabled": int(row["enabled"]),
            })

        # 转成列表，按照业务顺序排列（你可以定义个顺序字典，比如 p_change 排第一，volume 排第二）
        order = ["p_change", "gap", "volume", "amplitude", "share_cap", "mkt_cap", "stage_low"]
        result_groups = [groups[g] for g in order if g in groups]

        return {"status": "success", "def_version": def_version, "groups": result_groups}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.get("/api/label_params")
async def list_versions():
    try:
        r = db.query(
            "SELECT def_version, COUNT(*) AS cnt, MAX(updated_at) AS updated_at "
            "FROM params GROUP BY def_version ORDER BY def_version DESC",
            as_df=True,
        )
        data = [] if r is None or r.empty else r.to_dict("records")
        return {"status": "success", "versions": data}
    except Exception as e:
        return {"status": "error", "msg": str(e)}


@router.post("/api/label_params")
async def save_params(payload: dict):
    """payload: {rows: [{key, group_name, kind, cmp, display_name, rule, semantic_key, param_num, param_str, enabled}, ...]}
    每次保存新增一个 def_version，不覆盖旧版本。
    """
    try:
        rows = payload.get("rows")
        if not rows:
            return {"status": "error", "msg": "rows 为空"}

        new_version = datetime.now().strftime("%y%m%d_%H%M")

        sql = (
            "INSERT INTO params (def_version, `key`, group_name, kind, cmp, display_name, "
            "rule, semantic_key, param_num, param_str, enabled) "
            "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
        )
        for row in rows:
            rule = row.get("rule")
            if rule is not None and not isinstance(rule, str):
                rule = json.dumps(rule, ensure_ascii=False)
            db.execute(sql, (
                new_version,
                row["key"],
                row.get("group_name"),
                row.get("kind"),
                row.get("cmp"),
                row.get("display_name"),
                rule,
                row.get("semantic_key"),
                row.get("param_num"),
                row.get("param_str"),
                row.get("enabled", 1),
            ))

        return {"status": "success", "def_version": new_version, "count": len(rows)}
    except Exception as e:
        return {"status": "error", "msg": str(e)}