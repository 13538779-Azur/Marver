# -*- coding: utf-8 -*-
"""物理改名脚本：生成 6 张源表的中文列名 -> 英文字段名 ALTER SQL"""
import sys, os
sys.path.insert(0, os.path.abspath('.'))

from infra.core import db
from infra.contracts.name_mapping import DB_TO_EN

PROTECTED_TABLES = ["User_daily", "交易日", "交易明细", "日均线", "日线", "概要"]

def generate_alter_sql():
    print("🚀 开始生成源表字段物理改名 SQL...\n")
    
    alter_statements = []
    
    for table in PROTECTED_TABLES:
        print(f"=== 检查表: {table} ===")
        try:
            res = db.query(f"DESCRIBE `{table}`", as_df=True)
            if res is None or res.empty:
                print(f"  ⚠️ 表 {table} 不存在或为空，跳过。\n")
                continue
                
            # DataFrame 的列默认是 Field, Type, Null...
            for _, row in res.iterrows():
                col_name = row['Field']
                col_type = row['Type']
                col_null = "NULL" if row['Null'] == 'YES' else "NOT NULL"
                col_default = f"DEFAULT '{row['Default']}'" if row['Default'] is not None else ""
                
                # 如果这个字段在映射表里，且包含了中文
                if col_name in DB_TO_EN:
                    en_name = DB_TO_EN[col_name]
                    sql = f"ALTER TABLE `{table}` CHANGE `{col_name}` `{en_name}` {col_type} {col_null} {col_default};"
                    alter_statements.append(sql)
                    print(f"  [需改名] {col_name} -> {en_name}")
                elif any('\u4e00' <= char <= '\u9fff' for char in col_name):
                    print(f"  ⚠️ [未映射] 发现中文字段，但映射表里没有：{col_name} ({col_type})")
                    
            print("\n")
        except Exception as e:
            print(f"  ❌ 读取表 {table} 失败: {e}\n")

    print("=============================================")
    print("📋 最终生成 SQL 清单（请仔细核对后再执行）：")
    print("=============================================")
    for sql in alter_statements:
        print(sql)
        
    print("\n💡 提示：你可以把上述 SQL 复制到 Navicat/MySQL 执行，或者让我下一步生成自动化执行脚本。")

if __name__ == "__main__":
    generate_alter_sql()
