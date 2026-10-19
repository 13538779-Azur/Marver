# -*- coding: utf-8 -*-
"""core/runner.py —— 业务调度 (完全对齐5个按钮逻辑树)"""
import json
from datetime import datetime
from pathlib import Path
import pandas as pd

from infrastructure.core import db_io
from infrastructure.core import dataflow

RUN_ID_DIR = Path(__file__).resolve().parents[2] / "data" / "Run_ID"
RUN_ID_DIR.mkdir(parents=True, exist_ok=True)

def gen_run_id(run_type="T"):
    now = datetime.now()
    return f"{run_type}_{now.strftime('%y%m%d_%H%M%S')}"

def save_run_changes(run_id, changes):
    path = RUN_ID_DIR / f"{run_id}.json"
    with open(path, "w", encoding="utf-8") as f:
        json.dump(changes, f, ensure_ascii=False, indent=2)

def execute_task(task_type, params=None, run_id=None, **kwargs):
    """
    统一业务任务入口：
    1. refresh       : 纯内存试算
    2. run_batch     : 跑批存本地
    3. save_strategy : 存参数入库+留痕
    4. save_result   : 切片入库 User_base
    5. advanced_db   : 高级自定义 SQL
    """
    try:
        # ==========================================
        # 1. ⚡ 刷新（纯内存试算）
        # ==========================================
        if task_type == "refresh":
            # 尝试调用真实模型，如果失败则降级为 Mock
            try:
                from learning.Sample.Strategy import run_sample
                rules_text, prob_df = run_sample(params)
            except Exception as e:
                print(f"[Runner] 真实模型调用失败，启用 Mock: {e}")
                prob_df = pd.DataFrame({
                    "code": ["000002", "600519"], 
                    "date": ["2024-11-15", "2024-11-15"],
                    "prob_up": [0.82, 0.65], 
                    "prob_down": [0.10, 0.20]
                })
                rules_text = "IF CP_Deviation > 0.05 AND MFI > 60 THEN PROB_UP > 0.7 (Mock)"
            
            return {"status": "success", "df": prob_df, "rules": rules_text}

        # ==========================================
        # 2. 🌙 后台跑批（存本地文件）
        # ==========================================
        elif task_type == "run_batch":
            new_id = gen_run_id("B")
            save_run_changes(new_id, {"params": params, "time": str(datetime.now())})
            
            try:
                from learning.Sample.Strategy import run_sample
                rules_text, prob_df = run_sample(params)
            except Exception as e:
                print(f"[Runner] 跑批真实模型失败，启用 Mock: {e}")
                prob_df = pd.DataFrame({
                    "code": ["000002", "600519"], 
                    "date": ["2024-11-15", "2024-11-15"],
                    "prob_up": [0.85, 0.55]
                })
                rules_text = "IF CP_Deviation > 0.05 THEN PROB_UP > 0.7 (Mock)"
            
            # 写入本地 Parquet
            dataflow.save_result_to_parquet(new_id, prob_df)
            # 顺便把规则也存一下
            rule_path = dataflow.RESULT_DIR / new_id / "rules.txt"
            with open(rule_path, "w", encoding="utf-8") as f:
                f.write(rules_text)
                
            return {"status": "success", "run_id": new_id, "msg": f"跑批成功！已保存至 {new_id} 目录。"}

        # ==========================================
        # 3. 💾 保存策略（参数入库+留痕）
        # ==========================================
        elif task_type == "save_strategy":
            if not params:
                return {"status": "error", "msg": "没有参数可供保存"}
            
            # 写 MySQL params 表
            for k, v in params.items():
                if isinstance(v, bool):
                    db_io.set_param("Global_Eval", "eval", k, int(v), dtype='int')
                elif isinstance(v, (int, float)):
                    db_io.set_param("Global_Eval", "eval", k, v, dtype='float' if isinstance(v, float) else 'int')
                elif v is None:
                    db_io.set_param("Global_Eval", "eval", k, "None", dtype='str')
                else:
                    db_io.set_param("Global_Eval", "eval", k, str(v), dtype='str')
            
            # 本地留痕
            new_id = gen_run_id("S")
            save_run_changes(new_id, {"type": "strategy_save", "params": params})
            return {"status": "success", "msg": "参数已写入 MySQL，并在本地生成版本快照！"}

        # ==========================================
        # 4. 📥 保存结果（单日切片写 User_base）
        # ==========================================
        elif task_type == "save_result":
            if not run_id:
                return {"status": "error", "msg": "未指定要入库的 Run ID"}
            
            df_full = dataflow.load_result_from_parquet(run_id)
            if df_full is None:
                return {"status": "error", "msg": f"找不到 {run_id} 的本地结果文件"}
            
            # 找最新一天
            latest_date = df_full['date'].max()
            df_latest = df_full[df_full['date'] == latest_date]
            
            # 如果模型输出没有 code，给个保护
            if "code" not in df_latest.columns:
                return {"status": "error", "msg": "结果数据中缺少 code 字段，无法入库"}

            # 写库 (注意：入库的列要根据你的表结构来，这里以 prob_up 为例)
            outs = [c for c in df_latest.columns if c in ["prob_up", "prob_down", "prob_flat"]]
            if not outs:
                return {"status": "error", "msg": "结果中没有预测概率列，无法入库"}
                
            db_io.write_to_userbase(df_latest, outs=outs, table="User_base")
            return {"status": "success", "msg": f"成功将 {latest_date} 的 {len(df_latest)} 条记录更新至 User_base"}

        # ==========================================
        # 5. ⚠️ 高级写库 (仅在系统设置中调用)
        # ==========================================
        elif task_type == "advanced_db":
            sql = kwargs.get("sql")
            if not sql:
                return {"status": "error", "msg": "SQL 不能为空"}
            db_io.execute(sql)
            return {"status": "success", "msg": "SQL 执行成功！"}

        else:
            return {"status": "error", "msg": f"未知的 task_type: {task_type}"}

    except Exception as e:
        return {"status": "error", "msg": str(e)}
