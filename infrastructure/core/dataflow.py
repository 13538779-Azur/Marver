# -*- coding: utf-8 -*-
"""core/dataflow.py —— 数据格式转换与清洗搬运工
职责：
  1. 从 MySQL 拉取数据，清洗列名后生成 Qlib 所需的 CSV。
  2. 调用 Qlib 脚本将 CSV 转换为 .bin。
  3. 严格禁止在此处执行业务评价逻辑或写回 MySQL 正式表。
"""
import os
import subprocess
import pandas as pd
from pathlib import Path

from infrastructure.core import db_io
from infrastructure.core.paths import DATA_QLIB_CSV, DATA_QLIB_BIN, BASE_DIR
from infrastructure.core.column_mapping import translate_df_columns

# 确保目录存在 (兼容 str 和 Path)
os.makedirs(DATA_QLIB_CSV, exist_ok=True)
os.makedirs(DATA_QLIB_BIN, exist_ok=True)

def export_mysql_to_csv(table_name="日线"):
    """从 MySQL 导出 Qlib 所需的 CSV 格式。"""
    print(f"[dataflow] 开始从 MySQL ({table_name}) 导出数据到 CSV...")
    
    # 1. 依赖 db_io 拉取基础数据
    sql = f"SELECT * FROM `{table_name}`"
    df = db_io.query(sql, as_df=True)
    if df is None or len(df) == 0:
        print("[dataflow] 查询为空，导出取消。")
        return False
        
    # 2. 依赖 column_mapping 统一清洗列名
    df = translate_df_columns(df)
    
    # 3. 确保符合 Qlib 的最低要求
    required = ['code', 'date', 'open', 'high', 'low', 'close', 'volume']
    for col in required:
        if col not in df.columns:
            print(f"[dataflow] 缺失 Qlib 必需列: {col}，导出取消。")
            return False

    print(f"[dataflow] 成功拉取 {len(df)} 行数据，开始按股票分组导出...")
    
    # 4. 按 code 分组存为 CSV
    grouped = df.groupby("code")
    count = 0
    for code, group in grouped:
        group = group.copy()
        # Qlib 要求 symbol 列，且日期为标准格式
        group.rename(columns={"code": "symbol"}, inplace=True)
        group["date"] = pd.to_datetime(group["date"]).dt.strftime("%Y-%m-%d")
        
        # 写入 data/qlib_csv/000001.csv
        csv_path = DATA_QLIB_CSV / f"{code}.csv"
        # 保留必要列
        cols = ["symbol", "date"] + [c for c in group.columns if c not in ["symbol", "date"]]
        group[cols].to_csv(csv_path, index=False)
        count += 1
        
    print(f"[dataflow] 导出完成，共生成 {count} 个 CSV 文件。")
    return True

def dump_csv_to_bin():
    """调用 Qlib 脚本，把 CSV 转成 .bin 格式。"""
    print("[dataflow] 开始转换 CSV 为 Qlib Bin 格式...")
    
    script_path = BASE_DIR / "Strategies" / "qlib_src" / "scripts" / "dump_bin.py"
    if not script_path.exists():
        print(f"[dataflow] 找不到 dump_bin 脚本: {script_path}")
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
        print("[dataflow] Qlib Bin 转换成功。")
        return True
    except subprocess.CalledProcessError as e:
        print(f"[dataflow] Qlib Bin 转换失败，返回码: {e.returncode}")
        return False

if __name__ == "__main__":
    export_mysql_to_csv()
    dump_csv_to_bin()
