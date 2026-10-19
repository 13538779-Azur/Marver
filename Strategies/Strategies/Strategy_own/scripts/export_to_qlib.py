import sys
import os
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from infrastructure.core.loader import query

codes = ['000002', '600000']
placeholders = ','.join(['%s'] * len(codes))

sql = f"""
    SELECT code, 日期, 开盘, 最高, 最低, 收盘, 日成交量, 换手率TR
    FROM User_daily
    WHERE code IN ({placeholders})
    ORDER BY code, 日期
"""
df = query(sql, tuple(codes), as_df=True)

df = df.rename(columns={
    'code': 'symbol', '日期': 'date', '开盘': 'open',
    '最高': 'high', '最低': 'low', '收盘': 'close',
    '日成交量': 'volume', '换手率TR': 'turnover'
})
df['date'] = pd.to_datetime(df['date']).dt.strftime('%Y-%m-%d')
df['symbol'] = df['symbol'].str.lower()

# 创建目录
out_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '../data/qlib_csv'))
os.makedirs(out_dir, exist_ok=True)

# Qlib 要求：一只股票一个 CSV
for code, group in df.groupby('symbol'):
    # Qlib 要求列顺序是 date, open, high, low, close, volume ...
    group = group.drop(columns=['symbol'])
    file_path = os.path.join(out_dir, f"{code}.csv")
    group.to_csv(file_path, index=False)
    print(f"✅ 导出 {code}: {len(group)} 行 -> {file_path}")
