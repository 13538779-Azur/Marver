### process_sample.py 增加主升浪区间最大回撤
        buy_idx = t_idx - 1
        d0x_close = float(df.loc[d0x_idx, '收盘'])
        buy_close = float(df.loc[buy_idx, '收盘'])
        
        # 【修正】累积涨幅 = 该阶段最高收盘价 / D0x收盘价
        max_close_after_d0x = float(df.loc[d0x_idx:, '收盘'].max())
        cumulative_return = (max_close_after_d0x / d0x_close - 1) * 100
        ctx["features"]["cumulative_return"] = round(cumulative_return, 2)
        
        # 【修正】主升浪涨幅 = 最高收盘价 / 最佳买入日收盘价
        sub_after_buy = df.loc[buy_idx:]
        max_close_after_buy = float(sub_after_buy['收盘'].max())
        max_close_idx = sub_after_buy['收盘'].idxmax()
        
        rally_gain = (max_close_after_buy / buy_close - 1) * 100
        ctx["features"]["rally_cum_gain"] = round(rally_gain, 2)
        
        # 【新增】计算主升浪区间（买入日 -> 最高点）的绝对最大回撤
        sub_peak_period = df.loc[buy_idx:max_close_idx, '收盘']
        rolling_max = sub_peak_period.cummax()
        drawdown_series = (sub_peak_period / rolling_max - 1) * 100
        max_dd = drawdown_series.min() if not drawdown_series.empty else 0.0
        ctx["features"]["max_dd"] = round(max_dd, 2)