# -*- coding: utf-8 -*-
"""core/dataflow.py —— 数据调度与格式转换
职责：
  1. 数据导入转换：MySQL -> CSV -> Qlib Bin。
  2. 结果落地：大规模计算结果保存为本地 Parquet。
  3. 结果读取：从本地 Parquet 读取历史跑批结果。
严禁：在本文件内直接拼写复杂的业务 SQL 或直接连数据库（必须调用 db_io）。
"""

import os
import subprocess
import pandas as pd
import qlib
from pathlib import Path

from infrastructure.core import db_io

# 路径配置
DATA_DIR = Path(__file__).resolve().parents[2] / "data"
CSV_DIR = DATA_DIR / "qlib_csv"
BIN_DIR = DATA_DIR / "qlib_bin"
RESULT_DIR = DATA_DIR / "results"
ROOT_DIR = Path(__file__).resolve().parents[2]

# 确保目录存在
CSV_DIR.mkdir(parents=True, exist_ok=True)
BIN_DIR.mkdir(parents=True, exist_ok=True)
RESULT_DIR.mkdir(parents=True, exist_ok=True)

# ── 1. 输入：MySQL -> CSV -> Bin ──

def export_mysql_to_csv(table_name="User_daily"):
    """从 MySQL User_daily 导出 Qlib 所需的 CSV 格式。
    每个股票一个 CSV，且列名映射为 Qlib 标准格式。
    """
    print(f"[dataflow] 开始从 MySQL ({table_name}) 导出数据到 CSV...")
    
    # 依赖 db_io 执行纯 SQL，将中文列名映射为 Qlib 需要的英文字段
    sql = f"""
        SELECT code, 日期 as date, 开盘 as open, 最高 as high, 
               最低 as low, 收盘 as close, 日成交量 as volume, 换手率TR as turnover
        FROM `{table_name}`
    """
    df = db_io.query(sql, as_df=True)
    if df is None or len(df) == 0:
        print("[dataflow] 查询为空，导出取消。")
        return False
        
    print(f"[dataflow] 成功拉取 {len(df)} 行数据，开始按股票分组导出...")
    
    # 按 code 分组存为 CSV
    grouped = df.groupby("code")
    count = 0
    for code, group in grouped:
        group = group.copy()
        # 把 code 命名为 symbol，以匹配 dump_bin 的 --symbol_field_name
        group.rename(columns={"code": "symbol"}, inplace=True)
        # 确保日期是 YYYY-MM-DD 格式
        group["date"] = pd.to_datetime(group["date"]).dt.strftime("%Y-%m-%d")
        
        # 写入 data/qlib_csv/000001.csv
        csv_path = CSV_DIR / f"{code}.csv"
        group[["symbol", "date", "open", "high", "low", "close", "volume", "turnover"]].to_csv(
            csv_path, index=False
        )
        count += 1
        
    print(f"[dataflow] 导出完成，共生成 {count} 个 CSV 文件。")
    return True

def dump_csv_to_bin():
    """调用 Qlib 脚本，把 CSV 转成 .bin 格式。"""
    print("[dataflow] 开始转换 CSV 为 Qlib Bin 格式...")
    
    script_path = ROOT_DIR / "Strategies" / "qlib_src" / "scripts" / "dump_bin.py"
    if not script_path.exists():
        print(f"[dataflow] 找不到 dump_bin 脚本: {script_path}")
        return False

    # 构建终端命令
    cmd = [
        "python", str(script_path), "dump_all",
        "--data_path", str(CSV_DIR),
        "--qlib_dir", str(BIN_DIR),
        "--include_fields", "open,high,low,close,volume,turnover",
        "--symbol_field_name", "symbol",
        "--date_field_name", "date"
    ]
    
    try:
        # 在项目根目录执行，继承父环境
        subprocess.run(cmd, cwd=str(ROOT_DIR), check=True)
        print("[dataflow] Qlib Bin 转换成功。")
        return True
    except subprocess.CalledProcessError as e:
        print(f"[dataflow] Qlib Bin 转换失败，返回码: {e.returncode}")
        return False

# ── 2. 输出：结果落地与读取 ──

def save_result_to_parquet(run_id, df):
    """把 B_ 跑批的计算结果存为 Parquet。
    路径：data/results/<run_id>/result.parquet
    """
    if df is None or len(df) == 0:
        print(f"[dataflow] {run_id} 结果为空，跳过保存。")
        return None

    run_dir = RESULT_DIR / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    path = run_dir / "result.parquet"
    
    df.to_parquet(path, index=False)
    print(f"[dataflow] 结果已落盘：{path} (共 {len(df)} 行)")
    return path

def load_result_from_parquet(run_id):
    """读取指定 run_id 的历史 Parquet 结果。"""
    path = RESULT_DIR / run_id / "result.parquet"
    if path.exists():
        return pd.read_parquet(path)
    print(f"[dataflow] 未找到结果文件：{path}")
    return None

# ── 3. 辅助：UI 列表扫描 ──

def list_available_results():
    """扫描 results 目录，返回所有可用的跑批任务列表（供 UI 下拉框使用）。"""
    if not RESULT_DIR.exists():
        return []
    # 过滤掉非目录文件，只返回目录名（即 run_id）
    return sorted([d.name for d in RESULT_DIR.iterdir() if d.is_dir()], reverse=True)
