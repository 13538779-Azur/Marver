# -*- coding: utf-8 -*-
"""
infra/core/fetch_daily.py —— 盘后日线数据抓取引擎 (macOS 适配版)
职责：从新浪接口拉取最新日线，边存本地文本，边写入数据库。写库成功后删除本地文件。
"""
import os
import sys
import time
import requests

current_dir = os.path.dirname(os.path.abspath(__file__))
root_dir = os.path.dirname(os.path.dirname(current_dir))
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)

from infra.core import db_io

HEADERS = {
    'Referer': 'https://finance.sina.com.cn/',
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    'Accept': '*/*',
    'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
}

def fetch_sina_data(symbol):
    url = f"http://hq.sinajs.cn/list={symbol}"
    try:
        response = requests.get(url, headers=HEADERS, timeout=10)
        if response.status_code == 200:
            return response.text
    except Exception as e:
        print(f"获取数据失败: {e}")
    return None

def sync_daily_data(progress_cb=None):
    def log(msg):
        print(msg)
        if progress_cb: progress_cb(msg)

    log("🚀 开始从新浪抓取最新日线数据...")

    # 1. 获取网络最新交易日
    s0 = fetch_sina_data('sh000001')
    if not s0:
        log("❌ 无法获取大盘数据，抓取终止。")
        return False
        
    f = s0.split(',')
    ipo_date = f[30].replace('-', '/')

    # 2. 查询数据库里的最新交易日
    res = db_io.query("SELECT 交易日期, 日ID FROM 交易日 ORDER BY 交易日期 DESC LIMIT 1")
    if not res:
        log("❌ 数据库中没有交易日记录。")
        return False
    
    local_date, local_day_id = res[0]
    if hasattr(local_date, 'strftime'):
        local_date_str = local_date.strftime('%Y/%m/%d')
    else:
        local_date_str = str(local_date).replace('-', '/')

    if local_date_str >= ipo_date:
        log(f"✅ 最新数据已存在于本地：{local_date_str}，无需抓取。")
        return True

    # 3. 插入新的一天到 交易日 表
    log(f"🔄 发现新交易日 {ipo_date}，准备写入...")
    new_day_id = local_day_id + 1
    
    try:
        db_io.execute("INSERT INTO 交易日 (交易日期, 日ID) VALUES (%s, %s)", (ipo_date, new_day_id))
    except Exception as e:
        log(f"❌ 插入交易日失败: {e}")
        return False

    # 4. 从 概要 表获取所有股票代码
    log("🔄 正在获取股票列表...")
    res_codes = db_io.query("SELECT scode FROM 概要")
    all_codes = [r[0] for r in res_codes if r[0]]
    total_codes = len(all_codes)
    log(f"✅ 成功获取 {total_codes} 只股票。")

    # 🚨 核心：设置本地数据留存文件，记录新浪原始数据
    raw_data_file = os.path.join(root_dir, "data", f"sina_raw_{ipo_date.replace('/', '')}.txt")
    os.makedirs(os.path.dirname(raw_data_file), exist_ok=True)
    log(f"📝 原始数据将写入本地：{raw_data_file}")

    # 5. 分批抓取并入库
    batch_size = 195
    success_count = 0
    
    try:
        # 打开本地文件，准备追加写入
        with open(raw_data_file, "w", encoding="utf-8") as f_out:
            for i in range(0, total_codes, batch_size):
                batch_codes = all_codes[i : i + batch_size]
                request_str = ",".join(batch_codes)
                
                while True:
                    resp_text = fetch_sina_data(request_str)
                    if resp_text:
                        break
                    log("⚠️ 网络问题，等待 10 秒后重试...")
                    time.sleep(10)

                # 将原始文本先存入本地文件
                f_out.write(resp_text)
                f_out.flush()

                lines = resp_text.split(';\n')
                for line in lines:
                    if not line.strip(): continue
                    fields = line.split(',')
                    if len(fields) < 31: continue

                    code = fields[0][13:19]
                    if fields[8] == '0': 
                        continue

                    day_id_str = str(new_day_id)
                    if code < '600000':
                        daily_id = code + day_id_str
                    else:
                        daily_id = '1' + code[1:6] + day_id_str
                    
                    try:
                        if float(fields[4]) / float(fields[2]) > 1.097:
                            db_io.execute("UPDATE 概要 SET yearlytopdays = yearlytopdays + 1 WHERE pcode=%s", (code,))
                    except ZeroDivisionError:
                        pass

                    sql = """
                        INSERT INTO 日线 (代码, 日期, 开盘, 最低, 最高, 收盘, 成交额, 成交量, 昨收, 日线ID) 
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """
                    params = (code, fields[30], fields[1], fields[5], fields[4], fields[3], fields[9], fields[8], fields[2], daily_id)
                    try:
                        db_io.execute(sql, params)
                        success_count += 1
                    except Exception:
                        pass

                log(f"⏳ 抓取进度: {min(i + batch_size, total_codes)}/{total_codes} 只股票...")

        # 6. 更新交易日表的完成状态
        db_io.execute("UPDATE 交易日 SET 正常日线更新=CURRENT_TIMESTAMP() WHERE 交易日期=%s", (ipo_date,))
        log(f"🎉 日线抓取完毕！共入库 {success_count} 条最新数据。")
        
        # 🚨 7. 数据库更新结束，本地文件保留
        log(f"📁 数据已安全入库，本地原始文件保留在: {raw_data_file}")
            
        return True

    except Exception as e:
        log(f"❌ 抓取或更新数据库过程中发生异常: {e}")
        log(f"🔒 异常中止，本地原始文件已保留供核对: {raw_data_file}")
        return False

if __name__ == "__main__":
    sync_daily_data()