# -*- coding: utf-8 -*-
"""
sync_data/sync_fact_columns.py —— 源表事实列元数据同步工具
职责：
1. 自动读取 6 张核心源表的物理结构。
2. 对比 asset_registry 中的 fact_column。
3. 自动补齐新增列，自动废弃已删除列。
4. 单次手动运行，不接入自动调度。
"""
import sys, os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from infra.core import db
from infra.contracts.name_mapping import DB_TO_EN

PROTECTED_TABLES = ["User_daily", "交易日", "交易明细", "日均线", "日线", "概要"]

def sync_fact_columns():
    print("🚀 开始同步源表事实列 (fact_column)...")
    
    # 1. 收集所有物理列及其所属表
    physical_cols = {} # {col_name: [table1, table2]}
    for table in PROTECTED_TABLES:
        try:
            res = db.query(f"DESCRIBE `{table}`", as_df=True)
            if res is not None and not res.empty:
                for col in res['Field']:
                    if col not in physical_cols:
                        physical_cols[col] = []
                    physical_cols[col].append(table)
        except Exception as e:
            print(f"  ⚠️ 读取表 {table} 失败: {e}")

    # 2. 从 db 拉取活跃的 fact_column
    db_rows = db.query("SELECT id, `key`, display_name FROM asset_registry WHERE asset_type='fact_column' AND is_active=1", as_df=True)
    db_active = {}
    if db_rows is not None and not db_rows.empty:
        for _, r in db_rows.iterrows():
            db_active[r['key']] = r

    # 3. 中文反向映射
    EN_TO_CN = {v: k for k, v in DB_TO_EN.items()}

    # 4. 比对：新增
    added_count = 0
    for col, tables in physical_cols.items():
        if col not in db_active:
            display_name = EN_TO_CN.get(col, col)
            sql = """
                INSERT INTO asset_registry 
                (asset_type, `key`, display_name, category, dependencies, outputs, origin, version, is_active) 
                VALUES ('fact_column', %s, %s, '基础事实', NULL, NULL, 'preset', 1, 1)
            """
            db.execute(sql, (col, display_name))
            added_count += 1
            print(f"  [+] 新增: {col} (来源表: {','.join(tables)})")
    
    if added_count == 0:
        print("  (无新增列)")

    # 5. 比对：废弃
    deprecated_count = 0
    for col, r in db_active.items():
        if col not in physical_cols:
            db.execute("UPDATE asset_registry SET is_active = 0 WHERE id = %s", (r['id'],))
            deprecated_count += 1
            print(f"  [-] 废弃: {col} (物理表中已不存在)")
            
    if deprecated_count == 0:
        print("  (无废弃列)")

    print(f"\n✅ 同步完成！新增 {added_count} 个，废弃 {deprecated_count} 个。")

if __name__ == "__main__":
    sync_fact_columns()
