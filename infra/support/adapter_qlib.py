# -*- coding: utf-8 -*-
"""Infra/support/adapter_qlib.py —— Qlib 数据流与模型对接插口

role: Qlib 数据链路插口：MySQL → CSV → Bin 流转、标准校验、模型训练对接，状态记在 ctx.json 可断点续跑
not_do: 不算业务标签与选股（df 由上游给）；不直接连库（走 core.db）
surface: load_ctx / update_qlibtask；export_csv_prep / dump_bin_prep；validata_check_prep / validata_check_post；feed_data / receive_data
debt: validata_* 拼写应为 validate；状态机靠 ctx.json 手工维护，缺统一出口
职责：
  1. 承接人工标签，驱动数据流转状态机 (qlibtask)。
  2. MySQL -> CSV -> Bin 数据格式转换。
  3. Qlib 标准校验与模型训练对接。
  4. 严格通过 ctx.json 记录状态，支持断点续跑。
"""
import os
import json
import subprocess
import pandas as pd
from pathlib import Path
from datetime import datetime
from sklearn.tree import DecisionTreeClassifier, export_text

from infra.core import db
from infra.core.paths import BASE_DIR, DATA_QLIB_CSV, DATA_QLIB_BIN
from infra.contracts.schema.db_columns import translate_df_columns

# ==================== 状态机辅助函数 ====================

def _get_ctx_path(runid: str) -> Path:
    """获取对应 runid 的 ctx.json 路径"""
    # 假设有一个存放运行上下文的目录，可根据实际 paths.py 调整
    ctx_dir = BASE_DIR / "Infra" / "coordinate" / "ctx_store"
    os.makedirs(ctx_dir, exist_ok=True)
    return ctx_dir / f"{runid}_ctx.json"

def load_ctx(runid: str) -> dict:
    """读取当前 runid 的上下文"""
    ctx_path = _get_ctx_path(runid)
    if ctx_path.exists():
        with open(ctx_path, 'r', encoding='utf-8') as f:
            return json.load(f)
    # 初始化
    return {
        "runid": runid,
        "latest_qlibtask": "label_saved",
        "finished_qlibtasks": ["label_saved"],
        "created_at": datetime.now().isoformat(),
        "updated_at": datetime.now().isoformat()
    }

def update_qlibtask(runid: str, task_name: str) -> dict:
    """更新状态机：推进 latest_qlibtask 并追加 finished_qlibtasks"""
    ctx = load_ctx(runid)
    if task_name not in ctx["finished_qlibtasks"]:
        ctx["finished_qlibtasks"].append(task_name)
    ctx["latest_qlibtask"] = task_name
    ctx["updated_at"] = datetime.now().isoformat()
    
    ctx_path = _get_ctx_path(runid)
    with open(ctx_path, 'w', encoding='utf-8') as f:
        json.dump(ctx, f, indent=2, ensure_ascii=False)
    return ctx

# ==================== 核心流转节点 ====================

def validata_check_prep(runid: str, df_ml: pd.DataFrame, buy_idx) -> bool:
    """节点 check_prep：保存后、csv 前，格式预检"""
    print(f"[{runid}] [check_prep] 开始预检数据格式...")
    if df_ml is None or len(df_ml) == 0:
        print(f"[{runid}] [check_prep] 预检失败: df_ml 为空。")
        return False
    
    required = ['x_ratio', 'y_change']
    for col in required:
        if col not in df_ml.columns:
            print(f"[{runid}] [check_prep] 预检失败: 缺失特征列 {col}。")
            return False
            
    if buy_idx not in df_ml.index:
        print(f"[{runid}] [check_prep] 预检失败: buy_idx 不在 df_ml 索引中。")
        return False

    print(f"[{runid}] [check_prep] 预检通过。")
    update_qlibtask(runid, "check_prep")
    return True

def export_csv_prep(runid: str, table_name="日线") -> bool:
    """节点 gen_csv：从 MySQL 导出 Qlib 所需的 CSV 格式"""
    print(f"[{runid}] [gen_csv] 开始从 MySQL ({table_name}) 导出数据到 CSV...")
    os.makedirs(DATA_QLIB_CSV, exist_ok=True)
    
    sql = f"SELECT * FROM `{table_name}`"
    df = db.query(sql, as_df=True)
    if df is None or len(df) == 0:
        print(f"[{runid}] [gen_csv] 查询为空，导出取消。")
        return False
        
    df = translate_df_columns(df)
    
    required = ['code', 'date', 'open', 'high', 'low', 'close', 'volume']
    for col in required:
        if col not in df.columns:
            print(f"[{runid}] [gen_csv] 缺失 Qlib 必需列: {col}，导出取消。")
            return False

    grouped = df.groupby("code")
    for code, group in grouped:
        group = group.copy()
        group.rename(columns={"code": "symbol"}, inplace=True)
        group["date"] = pd.to_datetime(group["date"]).dt.strftime("%Y-%m-%d")
        csv_path = DATA_QLIB_CSV / f"{code}.csv"
        cols = ["symbol", "date"] + [c for c in group.columns if c not in ["symbol", "date"]]
        group[cols].to_csv(csv_path, index=False)
        
    print(f"[{runid}] [gen_csv] 导出完成。")
    update_qlibtask(runid, "gen_csv")
    return True

def dump_bin_prep(runid: str) -> bool:
    """节点 gen_bin：调用 Qlib 脚本，把 CSV 转成 .bin 格式"""
    print(f"[{runid}] [gen_bin] 开始转换 CSV 为 Qlib Bin 格式...")
    os.makedirs(DATA_QLIB_BIN, exist_ok=True)
    
    script_path = BASE_DIR / "qlib_src" / "scripts" / "dump_bin.py"
    if not script_path.exists():
        print(f"[{runid}] [gen_bin] 找不到 dump_bin 脚本: {script_path}")
        return False

    cmd = [
        "python", str(script_path), "dump_all",
        "--data_path", str(DATA_QLIB_CSV),
        "--qlib_dir", str(DATA_QLIB_BIN),
        "--include_fields", "open,high,low,close,volume",
        "--symbol_field_name", "symbol",
        "--date_field_name", "date"
    ]
    
    try:
        subprocess.run(cmd, cwd=str(BASE_DIR), check=True)
        print(f"[{runid}] [gen_bin] Qlib Bin 转换成功。")
        update_qlibtask(runid, "gen_bin")
        return True
    except subprocess.CalledProcessError as e:
        print(f"[{runid}] [gen_bin] Qlib Bin 转换失败，返回码: {e.returncode}")
        return False

def validata_check_post(runid: str) -> bool:
    """节点 check_post：bin 完成、投喂前，QLib 标准校验"""
    print(f"[{runid}] [check_post] 开始校验 Bin 目录结构...")
    # 简单校验目录下是否有 instruments 和 calendars 等基本结构
    # 实际情况可根据 Qlib 要求细化
    if not (DATA_QLIB_BIN / "calendars").exists() or not (DATA_QLIB_BIN / "instruments").exists():
        print(f"[{runid}] [check_post] 校验失败: 缺失 Qlib 标准目录。")
        return False
        
    print(f"[{runid}] [check_post] 校验通过。")
    update_qlibtask(runid, "check_post")
    return True

def feed_data(runid: str, df_ml: pd.DataFrame, buy_idx, feature_names=None) -> bool:
    """节点 feed_launch：提交 QLib，异步返回"""
    print(f"[{runid}] [feed_launch] 准备投喂数据并训练决策树...")
    if feature_names is None:
        feature_names = ['x_ratio', 'y_change']
        
    df_ml = df_ml.copy()
    df_ml['label_buy'] = 0
    if buy_idx in df_ml.index:
        df_ml.loc[buy_idx, 'label_buy'] = 1
    
    if len(df_ml) > 10 and df_ml['label_buy'].sum() > 0:
        X = df_ml[feature_names]
        y = df_ml['label_buy']
        clf = DecisionTreeClassifier(max_depth=3, class_weight='balanced', random_state=42)
        clf.fit(X, y)
        
        # 将结果暂存(模拟异步提交后生成结果文件)
        rules_text = export_text(clf, feature_names=feature_names, decimals=3)
        result_path = DATA_QLIB_BIN / f"{runid}_model_rules.txt"
        with open(result_path, 'w', encoding='utf-8') as f:
            f.write(rules_text)
            
        print(f"[{runid}] [feed_launch] 训练完成，规则已暂存。")
        update_qlibtask(runid, "feed_launch")
        return True
        
    print(f"[{runid}] [feed_launch] 数据量不足或无正样本，投喂取消。")
    return False

def receive_data(runid: str) -> str:
    """节点 fetch_result：扫描取回 QLib 结果"""
    print(f"[{runid}] [fetch_result] 扫描并取回 QLib 结果...")
    result_path = DATA_QLIB_BIN / f"{runid}_model_rules.txt"
    
    if not result_path.exists():
        print(f"[{runid}] [fetch_result] 未找到结果文件。")
        return "未提取到有效规则"
        
    with open(result_path, 'r', encoding='utf-8') as f:
        rules_text = f.read()
        
    print(f"[{runid}] [fetch_result] 结果取回成功。")
    update_qlibtask(runid, "fetch_result")
    
    # 触发终点闭环
    _close_flow(runid)
    return rules_text

def _close_flow(runid: str):
    """终点 flow_closed：feedback_ready.flag，闭环"""
    print(f"[{runid}] [flow_closed] 数据流闭环，写入 flag...")
    flag_path = DATA_QLIB_BIN / "feedback_ready.flag"
    with open(flag_path, 'w', encoding='utf-8') as f:
        f.write(f"Closed at {datetime.now().isoformat()} for runid {runid}")
        
    update_qlibtask(runid, "flow_closed")
    print(f"[{runid}] [flow_closed] 闭环完成。")

# ==================== 统一调度入口 ====================

def run_qlib_flow(runid: str, df_ml: pd.DataFrame, buy_idx):
    """统一调度入口：根据当前状态断点续跑"""
    ctx = load_ctx(runid)
    latest = ctx.get("latest_qlibtask", "label_saved")
    print(f"[{runid}] 当前状态: {latest}，开始断点续跑...")

    if latest == "label_saved":
        if not validata_check_prep(runid, df_ml, buy_idx): return
        latest = "check_prep"
    if latest == "check_prep":
        if not export_csv_prep(runid): return
        latest = "gen_csv"
    if latest == "gen_csv":
        if not dump_bin_prep(runid): return
        latest = "gen_bin"
    if latest == "gen_bin":
        if not validata_check_post(runid): return
        latest = "check_post"
    if latest == "check_post":
        if not feed_data(runid, df_ml, buy_idx): return
        latest = "feed_launch"
    if latest == "feed_launch":
        rules = receive_data(runid)
        print(f"[{runid}] 提取的最终规则:\n{rules}")

if __name__ == "__main__":
    # 测试模拟
    mock_runid = "20261030_1430"
    mock_df = pd.DataFrame({'x_ratio': [1,2,3], 'y_change': [4,5,6]})
    # run_qlib_flow(mock_runid, mock_df, buy_idx=1)