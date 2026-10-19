# -*- coding: utf-8 -*-
"""backtrader 最小 demo

数据：可转债 113013，2017-07-24 ~ 2023-xx
策略：SMA 10 / 30 交叉
输出：总收益 / 交易次数 / 最终资金
"""

import datetime
import pandas as pd
import backtrader as bt
import backtrader.indicators as btind


CSV = '/Users/Roni/Desktop/quant_code/backtrader-master/strategies/113013.csv'


class SmaCross(bt.Strategy):
    params = (('fast', 10), ('slow', 30),)

    def __init__(self):
        sma_fast = btind.SMA(period=self.p.fast)
        sma_slow = btind.SMA(period=self.p.slow)
        self.cross = btind.CrossOver(sma_fast, sma_slow)

    def next(self):
        if self.position.size:
            if self.cross < 0:
                self.sell()
        elif self.cross > 0:
            self.buy()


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

    cerebro = bt.Cerebro()
    cerebro.addstrategy(SmaCross)

    data = bt.feeds.PandasData(dataname=df)
    cerebro.adddata(data)

    cerebro.broker.setcash(100000.0)
    cerebro.broker.setcommission(commission=0.001)

    start = cerebro.broker.getvalue()
    print(f'初始资金: {start:.2f}')

    cerebro.run()

    end = cerebro.broker.getvalue()
    print(f'最终资金: {end:.2f}')
    print(f'总收益:   {(end/start - 1)*100:.2f}%')


if __name__ == '__main__':
    main()
