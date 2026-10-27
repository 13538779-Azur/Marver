# -*- coding: utf-8 -*-
"""
infra/core/patch_user_daily.py —— User_daily 宽表新增字段通用补丁模板
职责：扫描 User_daily 中目标字段为 NULL 的历史行，关联底层日线和均线进行数据补齐。
特性：分批更新，防止锁表；只动 User_daily 一张表。
"""
import os
import sys
import time

# 动态获取项目根目录并加入环境变量 (适配 infra/core/ 目录)
current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

from Infra.core import db_io

def run_patch():
    print("🚀 开始执行 User_daily 宽表字段补丁...")
    start_time = time.time()
    
    # 每次处理 10000 行，防止锁表
    batch_size = 10000
    total_updated = 0

    # 定义需要补全的 SQL 规则：字段名 -> 更新语句
    patches = {
        "CP": """
            UPDATE User_daily u
            JOIN 日线 d ON u.日线ID = d.日线ID
            SET u.CP = ROUND(d.成交额 / NULLIF(d.成交量, 0), 4)
            WHERE u.CP IS NULL
            LIMIT %s
        """,
        "TP": """
            UPDATE User_daily u
            JOIN 日线 d ON u.日线ID = d.日线ID
            SET u.TP = ROUND((d.最高 + d.最低 + d.收盘) / 3, 4)
            WHERE u.TP IS NULL
            LIMIT %s
        """,
        "盘后异动": """
            UPDATE User_daily u
            JOIN 日线 d ON u.日线ID = d.日线ID
            SET u.盘后异动 = ROUND(IFNULL(d.盘后成交量, 0) / NULLIF(d.成交量 + IFNULL(d.盘后成交量, 0), 0), 2)
            WHERE u.盘后异动 IS NULL
            LIMIT %s
        """,
        "TA3_TA5": """
            UPDATE User_daily u
            JOIN 日均线 a ON u.日线ID = a.ID
            SET u.TA3 = a.三日换手率, u.TA5 = a.五日换手率
            WHERE u.TA3 IS NULL OR u.TA5 IS NULL
            LIMIT %s
        """
    }

    for field, sql in patches.items():
        print(f"🔄 正在补全字段: {field} ...")
        field_count = 0
        
        while True:
            # 执行批量更新
            updated = db_io.execute(sql, (batch_size,))
            field_count += updated
            
            # 如果这一批没更新任何数据，说明补全完毕，跳出循环
            if updated == 0:
                break
                
            print(f"  ⏳ 已补齐 {field_count} 行...")
        
        print(f"  ✅ {field} 补齐完成，共计 {field_count} 行。")
        total_updated += field_count

    elapsed = time.time() - start_time
    print(f"🎉 补丁执行完毕！总更新行数: {total_updated}。耗时: {elapsed:.2f} 秒。")

if __name__ == "__main__":
    run_patch()
