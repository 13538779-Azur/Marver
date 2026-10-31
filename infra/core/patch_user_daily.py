# -*- coding: utf-8 -*-
"""
Infra/core/patch_user_daily.py —— User_daily 宽表新增字段通用补丁
职责：从源表(日线)和派生表(日均线)读取数据，补齐宽表缺失值。
"""
import os
import sys
import time

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

from Infra.core import loader

def run_patch():
    print("🚀 开始执行 User_daily 宽表字段补丁...")
    start_time = time.time()
    
    batch_size = 10000
    total_updated = 0

    # 修复点：加上 EXISTS 判断，防止源表无数据导致无限死循环
    patches = {
        "CP": """
            UPDATE User_daily u
            SET u.CP = (SELECT ROUND(d.成交额 / NULLIF(d.成交量, 0), 4) FROM 日线 d WHERE d.日线ID = u.日线ID)
            WHERE u.CP IS NULL 
              AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID)
            LIMIT %s
        """,
        "TP": """
            UPDATE User_daily u
            SET u.TP = (SELECT ROUND((d.最高 + d.最低 + d.收盘) / 3, 4) FROM 日线 d WHERE d.日线ID = u.日线ID)
            WHERE u.TP IS NULL
              AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID)
            LIMIT %s
        """,
        "盘后异动": """
            UPDATE User_daily u
            SET u.盘后异动 = (SELECT ROUND(IFNULL(d.盘后成交量, 0) / NULLIF(d.成交量 + IFNULL(d.盘后成交量, 0), 0), 2) FROM 日线 d WHERE d.日线ID = u.日线ID)
            WHERE u.盘后异动 IS NULL
              AND EXISTS (SELECT 1 FROM 日线 d WHERE d.日线ID = u.日线ID)
            LIMIT %s
        """,
        "TA3_TA5": """
            UPDATE User_daily u
            SET u.TA3 = (SELECT a.三日换手率 FROM 日均线 a WHERE a.ID = u.日线ID),
                u.TA5 = (SELECT a.五日换手率 FROM 日均线 a WHERE a.ID = u.日线ID)
            WHERE (u.TA3 IS NULL OR u.TA5 IS NULL)
              AND EXISTS (SELECT 1 FROM 日均线 a WHERE a.ID = u.日线ID)
            LIMIT %s
        """
    }

    for field, sql in patches.items():
        print(f"🔄 正在补全字段: {field} ...")
        field_count = 0
        
        while True:
            try:
                updated = loader.execute(sql, (batch_size,))
                field_count += updated
                
                if updated == 0:
                    break
                    
                print(f"  ⏳ 已补齐 {field_count} 行...")
            except Exception as e:
                print(f"  ❌ 更新 {field} 时发生错误: {e}")
                break
        
        print(f"  ✅ {field} 补齐完成，共计 {field_count} 行。")
        total_updated += field_count

    elapsed = time.time() - start_time
    print(f"🎉 补丁执行完毕！总更新行数: {total_updated}。耗时: {elapsed:.2f} 秒。")

if __name__ == "__main__":
    run_patch()
