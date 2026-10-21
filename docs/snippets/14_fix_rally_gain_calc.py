### process_sample.py 修正累积涨幅与主升浪涨幅的数学公式
    if t_idx is not None:
        ctx["T_idx"] = t_idx
        ctx["features"].update(rally_features)
        
        buy_idx = t_idx - 1
        d0x_close = float(df.loc[d0x_idx, '收盘'])
        buy_close = float(df.loc[buy_idx, '收盘'])
        
        # 【修正】累积涨幅 = 该阶段最高收盘价 / D0x收盘价
        max_close_after_d0x = float(df.loc[d0x_idx:, '收盘'].max())
        cumulative_return = (max_close_after_d0x / d0x_close - 1) * 100
        ctx["features"]["cumulative_return"] = round(cumulative_return, 2)
        
        # 【修正】主升浪涨幅 = 最高收盘价 / 最佳买入日收盘价
        max_close_after_buy = float(df.loc[buy_idx:, '收盘'].max())
        rally_gain = (max_close_after_buy / buy_close - 1) * 100
        ctx["features"]["rally_cum_gain"] = round(rally_gain, 2)
        
        # 计算单日最大回撤和回撤天数 (在主升浪窗口内)
        window_n = int(p.get("rally_window_n", 3))
        daily_returns = []
        drawdown_days = 0
        for k in range(t_idx, min(t_idx + window_n, len(df))):
            chg = (df.loc[k, '收盘'] / df.loc[k-1, '收盘'] - 1) * 100
            daily_returns.append(chg)
            if chg < 0:
                drawdown_days += 1
                
        single_day_drawdown = min(daily_returns) if daily_returns else 0.0
        
        # 构建传给公式引擎的 raw_metrics (使用真实的主升浪涨幅)
        raw_metrics = {
            "cumulative_return": cumulative_return,
            "daily_avg": rally_features["rally_daily_avg"],
            "single_day_drawdown": single_day_drawdown,
            "drawdown_days": drawdown_days
        }