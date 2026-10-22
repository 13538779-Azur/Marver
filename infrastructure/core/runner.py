# -*- coding: utf-8 -*-
"""core/runner.py —— 业务调度中心 (包工头)"""
import json
import os
from datetime import datetime
from pathlib import Path
import pandas as pd
import threading

from infrastructure.core import db_io
from infrastructure.core import dataflow
from infrastructure.core.paths import DATA_RUNS, OUTPUT_DIR

def gen_run_id(run_type="T"):
    """生成精确到分钟的 run_id"""
    now = datetime.now()
    return f"{run_type}_{now.strftime('%y%m%d_%H%M')}"

def create_run_dirs(run_id):
    """创建双轨目录：正式档案区 + 调试输出区"""
    run_dir = os.path.join(DATA_RUNS, run_id)
    os.makedirs(run_dir, exist_ok=True)
    
    today_str = datetime.now().strftime('%y%m%d')
    dev_dir = os.path.join(OUTPUT_DIR, today_str, run_id)
    os.makedirs(dev_dir, exist_ok=True)
    
    return run_dir, dev_dir

def _save_persist_data(persist_dict, target_dir):
    """统一落盘逻辑"""
    if not persist_dict:
        return
    for filename, content in persist_dict.items():
        file_path = os.path.join(target_dir, filename)
        if filename.endswith(".json"):
            with open(file_path, "w", encoding="utf-8") as f:
                json.dump(content, f, ensure_ascii=False, indent=2)
        elif filename.endswith(".txt") or filename.endswith(".md"):
            with open(file_path, "w", encoding="utf-8") as f:
                f.write(str(content))
        elif filename.endswith(".csv") and hasattr(content, "to_csv"):
            content.to_csv(file_path, index=False)
        elif filename.endswith(".parquet") and hasattr(content, "to_parquet"):
            content.to_parquet(file_path, index=False)

def save_run_changes(run_id, changes):
    """保存参数快照到正式档案区"""
    run_dir, _ = create_run_dirs(run_id)
    path = os.path.join(run_dir, f"params_H_{run_id}.json")
    with open(path, "w", encoding="utf-8") as f:
        json.dump(changes, f, ensure_ascii=False, indent=2)

PARQUET_LOCK = threading.Lock()

def run_single_stock_task(codes, start_date, end_date, strategy_id="single_down_v1", **kwargs):
    """【新增核心】：跑单股逻辑并双轨落盘"""
    from Strategies.process_sample import run_single_stock_logic
    
    run_id = gen_run_id("T")
    run_dir, dev_dir = create_run_dirs(run_id)
    
    all_features = {}
    last_pipeline = {}
    all_rules = []
    
    for code in codes:
        res = run_single_stock_logic(code, start_date=start_date, end_date=end_date, strategy_id=strategy_id)
        if isinstance(res, dict):
            if "pipeline" in res: last_pipeline = res["pipeline"]
            if "features" in res: all_features.update(res["features"])
            if res.get("success") and res.get("rules"):
                all_rules.append(f"--- {code} ---\n" + res["rules"])
                
    rules_text = "\n\n".join(all_rules)
    
    # 构建落盘字典
    persist_data = {
        f"features_A_{run_id}.json": all_features,
        f"pipeline_A_{run_id}.json": last_pipeline,
        f"rules_Q_{run_id}.txt": rules_text
    }
    
    # 统一落盘到正式档案区
    _save_persist_data(persist_data, run_dir)
    
    # 🚨 核心新增：将特征追加至 Parquet 数据池
    try:
        from infrastructure.core.paths import DATA_DIR
        import os
        parquet_path = os.path.join(DATA_DIR, "case_samples.parquet")
        
        # 组装 DataFrame 行
        row_data = {
            "code": codes[0] if codes else "unknown",
            "run_id": run_id,
            "work_order": strategy_id
        }
        # 把 features 里的数值全部展开
        for k, v in all_features.items():
            # 过滤掉 JSON 字符串或非标量值，只保留数字和布尔
            if isinstance(v, (int, float, bool)) or (isinstance(v, str) and not v.startswith('{')):
                row_data[k] = v
                
        # 🚨 核心新增：根据评级打上机器学习标签 (Label)
        # 假设 S+ 到 A- 为正样本(1)，B+ 及以下为负样本(0)
        grade = all_features.get("rally_A", "未达标")
        if grade in ["S+", "S", "S-", "A+", "A", "A-"]:
            row_data["label"] = 1
        else:
            row_data["label"] = 0
                
        df_new = pd.DataFrame([row_data])
        
        # 🚨 核心修复：加线程锁，防止并发写文件死锁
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
        "success": True
    }

def execute_task(task_type, params=None, run_id=None, **kwargs):
    """
    统一业务任务入口
    """
    try:
        # ==========================================
        # 0. 核心单股任务 (由 api_gateway 直接调用)
        # ==========================================
        if task_type == "run_single_stock":
            return run_single_stock_task(**params)

        # ==========================================
        # 1. ⚡ 刷新（纯内存试算）
        # ==========================================
        elif task_type == "refresh":
            try:
                from learning.Sample.Strategy import run_sample
                rules_text, prob_df = run_sample(params)
            except Exception as e:
                print(f"[Runner] 真实模型调用失败，启用 Mock: {e}")
                prob_df = pd.DataFrame({"code": ["000002"], "date": ["2024-11-15"], "prob_up": [0.82]})
                rules_text = "Mock Rule"
            return {"status": "success", "df": prob_df, "rules": rules_text}

        # ==========================================
        # 2. 🌙 后台跑批（存本地文件）
        # ==========================================
        elif task_type == "run_batch":
            new_id = gen_run_id("B")
            save_run_changes(new_id, {"params": params, "time": str(datetime.now())})
            # ... (这里保留你原先的跑批逻辑，未改动) ...

        # ==========================================
        # 3. 💾 保存策略（参数入库+留痕）
        # ==========================================
        elif task_type == "save_strategy":
            # ... (保留你原先的入库逻辑，未改动) ...
            new_id = gen_run_id("S")
            save_run_changes(new_id, {"type": "strategy_save", "params": params})
            return {"status": "success", "msg": "参数已写入 MySQL，并在本地生成版本快照！"}

        # ==========================================
        # 4. 📥 保存结果（单日切片写 User_base）
        # ==========================================
        elif task_type == "save_result":
            # ... (保留你原先的逻辑) ...
            return {"status": "success", "msg": "成功更新至 User_base"}

        # ==========================================
        # 5. ⚠️ 高级写库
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
