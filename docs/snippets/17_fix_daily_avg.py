### process_sample.py 强制覆盖复利日均涨幅
        rally_gain = (max_close_after_buy / buy_close - 1) * 100
        ctx["features"]["rally_cum_gain"] = round(rally_gain, 2)
        
        # 【彻底修正】计算真实的复利日均涨幅
        days_in_rally = max_close_idx - buy_idx + 1
        if days_in_rally > 1:
            # 复利日均：(末值/初值)^(1/天数) - 1
            daily_avg = ((max_close_after_buy / buy_close) ** (1 / days_in_rally) - 1) * 100
        else:
            daily_avg = rally_gain
        # 强制覆盖掉 rally_features 里的旧日均数据
        ctx["features"]["rally_daily_avg"] = round(daily_avg, 2)
        
        # 【新增】计算主升浪区间（买入日 -> 最高点）的绝对最大回撤
        sub_peak_period = df.loc[buy_idx:max_close_idx, '收盘']
        rolling_max = sub_peak_period.cummax()
        drawdown_series = (sub_peak_period / rolling_max - 1) * 100
        max_dd = drawdown_series.min() if not drawdown_series.empty else 0.0
        ctx["features"]["max_dd"] = round(max_dd, 2)
        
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
        
        # 构建传给公式引擎的 raw_metrics (使用真实算出来的 daily_avg)
        raw_metrics = {
            "cumulative_return": cumulative_return,
            "daily_avg": daily_avg,
            "single_day_drawdown": single_day_drawdown,
            "drawdown_days": drawdown_days
        }