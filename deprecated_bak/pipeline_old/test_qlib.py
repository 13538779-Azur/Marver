import qlib
from qlib.data import D
from qlib.config import REG_CN

def main():
    # 1. 初始化 Qlib
    provider_uri = "./factory/data/qlib_bin"
    qlib.init(provider_uri=provider_uri, region=REG_CN)

    # 2. 读取数据
    instruments = ["000002", "600000"]
    fields = ["$open", "$high", "$low", "$close", "$volume", "$turnover"]

    print("⏳ 正在从 Qlib 读取数据...")
    df = D.features(instruments, fields, start_time="2024-11-01", end_time="2026-10-17")
    print("✅ Qlib 读取成功！数据预览：")
    print(df.head())
    print(f"总行数: {len(df)}")

if __name__ == '__main__':
    main()
