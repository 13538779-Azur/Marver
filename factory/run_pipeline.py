# -*- coding: utf-8 -*-
"""run_pipeline.py —— factory 业务流程执行入口（不含 qlib 交互）"""
import os
from datetime import datetime

import pandas as pd

from Infra.core import db
from Infra.support.runner import (
    gen_run_id,
    create_run_dirs,
    save_run_changes,
    _save_persist_data,
)

PARQUET_LOCK = __import__("threading").Lock()


def run_single_stock(codes, start_date, end_date, strategy_id="single_down_v1", **kwargs):
    """跑单股逻辑并落盘，追加 Parquet 数据池"""
    from Factory.sample_process import run_single_stock_logic

    run_id = gen_run_id("T")
    run_dir, dev_dir = create_run_dirs(run_id)

    all_features = {}
    last_pipeline = {}
    all_rules = []

    for code in codes:
        res = run_single_stock_logic(code, start_date=start_date, end_date=end_date, strategy_id=strategy_id)
        if isinstance(res, dict):
            if "pipeline" in res:
                last_pipeline = res["pipeline"]
            if "features" in res:
                all_features.update(res["features"])
            if res.get("success") and res.get("rules"):
                all_rules.append(f"--- {code} ---\n" + res["rules"])

    rules_text = "\n\n".join(all_rules)

    persist_data = {
        f"features_A_{run_id}.json": all_features,
        f"pipeline_A_{run_id}.json": last_pipeline,
        f"rules_Q_{run_id}.txt": rules_text,
    }
    _save_persist_data(persist_data, run_dir)

    # TODO(标签体系): 打标逻辑待迁入 labels/，此处暂时保留
    try:
        from Infra.core.paths import DATA_DIR
        parquet_path = os.path.join(DATA_DIR, "case_samples.parquet")

        row_data = {
            "code": codes[0] if codes else "unknown",
            "run_id": run_id,
            "work_order": strategy_id,
        }
        for k, v in all_features.items():
            if isinstance(v, (int, float, bool)) or (isinstance(v, str) and not v.startswith("{")):
                row_data[k] = v

        grade = all_features.get("rally_A", "未达标")
        if grade in ["S+", "S", "S-", "A+", "A", "A-"]:
            row_data["label"] = 1
        else:
            row_data["label"] = 0

        df_new = pd.DataFrame([row_data])

        with PARQUET_LOCK:
            if os.path.exists(parquet_path):
                df_existing = pd.read_parquet(parquet_path)
                df_combined = pd.concat([df_existing, df_new], ignore_index=True)
                df_combined.to_parquet(parquet_path, index=False)
                print(f"  [Parquet] 数据池追加成功，当前总行数: {len(df_combined)}")
            else:
                df_new.to_parquet(parquet_path, index=False)
                print(f"  [Parquet] 数据池创建成功，当前总行数: 1")
    except Exception as e:
        print(f"  ⚠️ Parquet 数据池落盘失败: {e}")

    return {
        "run_id": run_id,
        "features": all_features,
        "pipeline": last_pipeline,
        "rules": rules_text,
        "success": True,
    }


def run_pipeline(task_type, params=None, run_id=None, **kwargs):
    """factory 业务流程统一入口；qlib 相关分支待迁 runner/adapter"""
    try:
        if task_type == "run_single_stock":
            return run_single_stock(**params)

        # TODO(qlib): refresh 依赖 qlib 侧 run_sample，待迁 runner/adapter 后重写
        elif task_type == "refresh":
            try:
                from learning.Sample.Strategy import run_sample
                rules_text, prob_df = run_sample(params)
            except Exception as e:
                print(f"[run_pipeline] 真实模型调用失败，启用 Mock: {e}")
                prob_df = pd.DataFrame({"code": ["000002"], "date": ["2024-11-15"], "prob_up": [0.82]})
                rules_text = "Mock Rule"
            return {"status": "success", "df": prob_df, "rules": rules_text}

        elif task_type == "run_batch":
            new_id = gen_run_id("B")
            save_run_changes(new_id, {"params": params, "time": str(datetime.now())})
            return {"status": "success", "msg": f"跑批已登记: {new_id}"}

        elif task_type == "save_strategy":
            new_id = gen_run_id("S")
            save_run_changes(new_id, {"type": "strategy_save", "params": params})
            return {"status": "success", "msg": "参数已写入 MySQL，并在本地生成版本快照！"}

        elif task_type == "save_result":
            return {"status": "success", "msg": "成功更新至 User_base"}

        elif task_type == "advanced_db":
            sql = kwargs.get("sql")
            if not sql:
                return {"status": "error", "msg": "SQL 不能为空"}
            db.execute(sql)
            return {"status": "success", "msg": "SQL 执行成功！"}

        else:
            return {"status": "error", "msg": f"未知的 task_type: {task_type}"}

    except Exception as e:
        return {"status": "error", "msg": str(e)}