# -*- coding: utf-8 -*-
"""vectorbt 最小 demo

数据：可转债 113013
策略：SMA 10 / 30 交叉
"""

import pandas as pd
import numpy as np
import vectorbt as vbt


CSV = '/Users/Roni/Desktop/quant_code/backtrader-master/strategies/113013.csv'


def load_df(path):
    df = pd.read_csv(path)
    df = df.rename(columns={
        'TRADE_DATE': 'date',
        'OPEN_PRICE': 'open',
        'HIGH_PRICE': 'high',
        'LOW_PRICE': 'low',
        'CLOSE_PRICE': 'close',
        'VOLUME': 'volume',
    })
    df = df[['date', 'open', 'high', 'low', 'close', 'volume']].copy()
    df['date'] = pd.to_datetime(df['date'])
    df = df.set_index('date').sort_index()
    return df


def main():
    df = load_df(CSV)
    print(f'数据: {len(df)} 行，{df.index[0].date()} ~ {df.index[-1].date()}')

    close = df['close']

    # SMA
    fast = close.rolling(10).mean()
    slow = close.rolling(30).mean()

    # 信号：快线上穿慢线 → 买入；下穿 → 卖出
    entries = (fast > slow) & (fast.shift(1) <= slow.shift(1))
    exits   = (fast < slow) & (fast.shift(1) >= slow.shift(1))

    print(f'买入信号: {entries.sum()} 次')
    print(f'卖出信号: {exits.sum()} 次')

    # 回测
    pf = vbt.Portfolio.from_signals(
        close,
        entries,
        exits,
        init_cash=100000,
        fees=0.001,
        freq='1D',
    )

    print()
    print(f'初始资金: 100000.00')
    print(f'最终资金: {pf.final_value():.2f}')
    print(f'总收益:   {pf.total_return()*100:.2f}%')
    print(f'交易次数: {pf.trades.count()}')
    print(f'胜率:     {pf.trades.win_rate()*100:.2f}%' if pf.trades.count() > 0 else '胜率: —')


if __name__ == '__main__':
    main()
