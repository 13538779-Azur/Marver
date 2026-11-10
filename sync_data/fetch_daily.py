# -*- coding: utf-8 -*-
"""
Factory/datasync/fetch_daily.py —— 新浪行情数据下载与日线入库 (最终版)
职责：
  1. 自动判断并维护 交易日 表 (有交易且不在表内，则 MAX(日ID)+1)
  2. 抓取新浪数据，存入带表头的本地文件
  3. 只向 日线 表追加数据 (不碰概要等表)
"""
import os
import sys
import time
import requests

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

from infra.core import db
from infra.core.paths import DATA_DIR

HEADERS = {
    'Referer': 'https://finance.sina.com.cn/',
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': '*/*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
}

CSV_HEADERS = [
    "code", "name", "今开", "prev_close", "现价", "high", "low", 
    "买一价", "卖一价", "volume", "amount", 
    "买一量", "买一价2", "买二量", "买二价", "买三量", "买三价", "买四量", "买四价", "买五量", "买五价",
    "卖一量", "卖一价2", "卖二量", "卖二价", "卖三量", "卖三价", "卖四量", "卖四价", "卖五量", "卖五价",
    "date", "时间", "状态"
]

def fetch_sina_data(symbols):
    url = f"http://hq.sinajs.cn/list={symbols}"
    try:
        response = requests.get(url, headers=HEADERS, timeout=10)
        if response.status_code == 200:
            return response.text
    except Exception as e:
        print(f"获取数据失败: {e}")
    return None

def run_download_and_save(progress_cb=None):
    def log(msg):
        print(msg)
        if progress_cb: progress_cb(msg)

    log("🚀 开始从新浪下载全市场数据...")

    # 1. 获取网络最新交易日
    s0 = fetch_sina_data('sh000001')
    if not s0:
        log("❌ 无法获取大盘数据，终止。")
        return False
    
    f0 = s0.split(',')
    trade_date = f0[30] # 格式 2026-10-27
    ipo_date = trade_date.replace('-', '')

    # 2. 数据库准备 (date公共日历标记)
    try:
        date_logged = False

            
        # 从概要表获取白名单
        res_codes = db.query("SELECT scode FROM 概要")
        whitelist = set(str(r['scode']).strip().lower() for r in res_codes if r and r.get('scode'))
        log(f"✅ 白名单加载 {len(whitelist)} 只股票。")
    except Exception as e:
        log(f"❌ 数据库初始化失败: {e}")
        return False

    # 3. 准备本地文件
    raw_sina_dir = os.path.join(DATA_DIR, "raw_sina")
    os.makedirs(raw_sina_dir, exist_ok=True)
    raw_data_file = os.path.join(raw_sina_dir, f"sina_raw_{ipo_date}.txt")
    log(f"📝 原始数据将写入本地：{raw_data_file}")

    # 4. 格式化请求code
    formatted_codes = []
    for c in whitelist:
        if c.startswith('sh') or c.startswith('sz'):
            formatted_codes.append(c)
        elif c.startswith('6'):
            formatted_codes.append(f"sh{c}")
        else:
            formatted_codes.append(f"sz{c}")

    total = len(formatted_codes)
    batch_size = 195
    success_count = 0
    insert_count = 0

    try:
        with open(raw_data_file, "w", encoding="utf-8") as f_out:
            f_out.write("\t".join(CSV_HEADERS) + "\n")
            
            for i in range(0, total, batch_size):
                batch = formatted_codes[i:i+batch_size]
                request_str = ",".join(batch)
                
                while True:
                    resp_text = fetch_sina_data(request_str)
                    if resp_text:
                        break
                    log("⚠️ 网络问题，等待 10 秒后重试...")
                    time.sleep(10)
                
                # 解析数据
                for line in resp_text.split(';\n'):
                    if '=""' in line or not line.strip():
                        continue
                    
                    try:
                        code_part = line.split('="')[0].replace('var hq_str_', '')
                        data_part = line.split('="')[1].replace('";', '')
                        fields = data_part.split(',')
                        
                        if len(fields) < 32:
                            continue
                            
                        pure_code = code_part[2:] # 去掉 sh/sz
                        
                        # --- 写入本地文件 ---
                        row = [pure_code] + fields
                        if len(row) < len(CSV_HEADERS):
                            row += [""] * (len(CSV_HEADERS) - len(row))
                        row = row[:len(CSV_HEADERS)]
                        f_out.write("\t".join(row) + "\n")
                        success_count += 1
                        
                        # --- 只写 日线 表 ---
                        if fields[8] != '0': # 有volume才入库
                            # 核心极简逻辑：每支股找各自最大的一个day_id，+1
                            res_self = db.query(f"SELECT day_id FROM 日线 WHERE code = '{pure_code}' ORDER BY date DESC LIMIT 1")
                            if res_self and res_self[0].get('day_id'):
                                new_seq = int(str(res_self[0]['day_id'])[-4:]) + 1
                            else:
                                new_seq = 1
                                
                            # 拼接day_id
                            if pure_code < '600000':
                                daily_id = pure_code + str(new_seq)
                            else:
                                daily_id = '1' + pure_code[1:6] + str(new_seq)
                                
                            sql = """
                                INSERT IGNORE INTO 日线 (code, date, open, low, high, close, amount, volume, prev_close, day_id) 
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                            """
                            params = (pure_code, trade_date, fields[1], fields[5], fields[4], fields[3], fields[9], fields[8], fields[2], daily_id)
                            try:
                                db.execute(sql, params)
                                insert_count += 1
                                
                                # 顺便记录到公共日历（只插date，日ID交给数据库自增）
                                if not date_logged:
                                    db.execute(f"INSERT IGNORE INTO 交易日 (交易date) VALUES ('{trade_date}')")
                                    date_logged = True
                            except Exception:
                                pass
                                
                    except Exception:
                        continue
                
                f_out.flush()
                log(f"⏳ 下载进度: {min(i + batch_size, total)}/{total} 只股票...")
                time.sleep(0.5)

        log(f"🎉 下载完毕！本地保存 {success_count} 条，入库日线 {insert_count} 条。")
        return True

    except Exception as e:
        log(f"❌ 处理过程中发生异常: {e}")
        return False

if __name__ == "__main__":
    run_download_and_save()
