# -*- coding: utf-8 -*-
"""
单股全流程处理 (二维流水线架构)
列1: 主流程 (寻底/找锚点/切分)
列2: 回写动作 (市值回写 T01)
列3: 防伪检查 (D0x/D3 事后验证)
列4: 滚动统计 (T03 特征提取)
"""
import os
import sys
import pandas as pd
import numpy as np

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core import db_io
from Strategies.params.params_control import get_sampleinput_params

from Strategies.evaluator.evaluator import _calc_eval_axis
from Strategies.contracts.adapter_qlib import train_decision_tree
from Strategies.indicators.indicators import find_d0x, find_d1, find_d2, find_d3, find_rally_t, calc_phase_stats
from Strategies.evaluator.verify import verify_d0x, verify_d3
from Strategies.evaluator.rally import evaluate_rally_grades





def evaluate_basic(df: pd.DataFrame, d0x_idx: int, share_cap: float) -> dict:
    """计算基础指标：流通股本、阶段低价、流通市值 (原 sample_input_evaluate 内联)"""
    results = {}
    results["share_cap_value"] = round(share_cap, 2)
    if d0x_idx is not None and d0x_idx < len(df):
        results["stage_low_value"] = round(float(df.loc[d0x_idx, '最低']), 2)
        d0x_close = float(df.loc[d0x_idx, '收盘'])
    else:
        results["stage_low_value"] = 0.0
        d0x_close = 0.0
    results["mkt_cap_value"] = round(share_cap * d0x_close, 2)
    return results

def run_single_stock_logic(code="605179", start_date="2026-06-29", end_date="2026-10-19", strategy_id="single_down_v1", rules=None):
    # 1. 初始化状态机与特征上下文
    pipeline_status = {
        "T01_基础评估": {"status": "pending", "reason": ""},
        "T02_01_寻底": {"status": "pending", "reason": ""},
        "T02_02_找拐点": {"status": "pending", "reason": ""},
        "T02_03_找地量": {"status": "pending", "reason": ""},
        "T02_04_阶段切分": {"status": "pending", "reason": ""},
        "T02_04_Backwrite_市值": {"status": "pending", "reason": ""},
        "T02_04_Verify_D0x": {"status": "pending", "reason": ""},
        "T02_05_找异动": {"status": "pending", "reason": ""},
        "T02_05_Verify_D3": {"status": "pending", "reason": ""},
        "T02_06_主升浪": {"status": "pending", "reason": ""},
        "T02_07_最佳买点": {"status": "pending", "reason": ""},
        "T03_Roll_01_阶段特征": {"status": "pending", "reason": ""},
        "T03_Roll_02_主升浪表现": {"status": "pending", "reason": ""},
    }
    ctx = {"rules_text": "", "features": {}}

    def mark_failed(step_key, reason):
        """标记某一步失败，并自动将其余 pending 标记为 skipped（如果是致命错误）"""
        pipeline_status[step_key] = {"status": "failed", "reason": reason}
        for k in pipeline_status:
            if pipeline_status[k]["status"] == "pending":
                pipeline_status[k] = {"status": "skipped", "reason": "前序失败或未执行"}

    # ================= 加载数据 =================
    sql = f"SELECT * FROM User_daily WHERE code = '{code}' ORDER BY 日期 ASC"
    df = db_io.query(sql, as_df=True)
    if df.empty:
        mark_failed("T01_基础评估", "未找到数据")
        return _build_result(pipeline_status, ctx)
    
    numeric_cols = ['开盘', '最高', '最低', '收盘', '日成交量', '日成交额', 'CP', 'TP', '换手率TR', 'TA3', 'TA5', 'MA20', 'MA40', 'MA45', 'MA60']
    for c in numeric_cols:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors='coerce')
    df['日期'] = pd.to_datetime(df['日期'])
    df = df.reset_index(drop=True)
    df['x_ratio'] = (df['换手率TR'] / df['TA5'].replace(0, np.nan)).round(2).fillna(0)
    df['y_change'] = (df['收盘'].pct_change() * 100).round(2)
    p = get_sampleinput_params(strategy_id)
    df['TA20'] = df['换手率TR'].rolling(p.get("ta_window", 20)).mean()
    
    pipeline_status["T01_基础评估"] = {"status": "passed", "reason": "基础数据加载成功"}

    # ================= 列1：主流程 =================
    start_dt = pd.to_datetime(start_date)
    end_dt = pd.to_datetime(end_date)
    df_scope = df[(df['日期'] >= start_dt) & (df['日期'] <= end_dt)]
    
    if df_scope.empty:
        mark_failed("T02_01_寻底", "区间内无数据")
        return _build_result(pipeline_status, ctx)
        
    # T02_01 寻底 D0x
    d0x_idx = find_d0x(df_scope)
    if d0x_idx is None:
        if p.get("strict_mode_S01_H", False):
            mark_failed("T02_01_寻底", "严格模式：未找到区间最低点，中断")
            return _build_result(pipeline_status, ctx)
        d0x_idx = df_scope.index[-1]  # 兜底使用区间最后一天
    d0x_low = df.loc[d0x_idx, '最低']
    ctx.update({"D0x_idx": d0x_idx, "D0x_low": d0x_low})
    pipeline_status["T02_01_寻底"] = {"status": "passed", "reason": f"找到 D0x"}

    # T02_02 找拐点 D1
    d1_idx = find_d1(df, d0x_idx)
    ctx["features"]["has_d1"] = (d1_idx is not None)
    if d1_idx is None:
        if p.get("strict_mode_S02_H", False):
            mark_failed("T02_02_找拐点", "严格模式：未找到 MA60 拐点，中断")
            return _build_result(pipeline_status, ctx)
        # 宽容模式：D1没找到，用D0x兜底，继续往下跑
        d1_idx = d0x_idx
        pipeline_status["T02_02_找拐点"] = {"status": "failed", "reason": "未找到 MA60 拐点，降级使用 D0x"}
    else:
        pipeline_status["T02_02_找拐点"] = {"status": "passed", "reason": f"找到 D1"}
    ctx.update({"D1_idx": d1_idx})

    # T02_03 找地量 D2
    d2_idx = find_d2(df, d1_idx, d0x_idx)
    if d2_idx is None:
        if p.get("strict_mode_S03_H", False):
            mark_failed("T02_03_找地量", "严格模式：地量期数据不足，中断")
            return _build_result(pipeline_status, ctx)
        d2_idx = d1_idx
        pipeline_status["T02_03_找地量"] = {"status": "failed", "reason": "地量期数据不足，降级使用 D1"}
    else:
        pipeline_status["T02_03_找地量"] = {"status": "passed", "reason": f"找到 D2"}
    ctx.update({"D2_idx": d2_idx})

    # T02_04 阶段切分
    n_pd2 = p["pd2_length"] 
    pd2_start = max(d1_idx, d2_idx - n_pd2 + 1)
    ctx["pd2_start"] = pd2_start
    pipeline_status["T02_04_阶段切分"] = {"status": "passed", "reason": "PD1/PD2/PD3 区间划定"}

    # ================= 列2：回写动作（T01 基础评估） =================
    # 1. 获取真实流通股本 (从 DB)
    share_info = db_io.query(f"SELECT share FROM User_base WHERE code = '{code}' LIMIT 1")
    real_share_cap = float(share_info[0][0]) if share_info else 0.0
    
    # 2. 调用解耦的 basic_evaluate 纯计算模块
    basic_raw = evaluate_basic(df, d0x_idx, real_share_cap)
    ctx["mkt_cap"] = basic_raw["mkt_cap_value"]

    # 3. 组合参数与客观数值，生成最终状态
    def _get_f(k):
        v = p.get(k)
        return float(v) if v is not None and v != "None" else None

    ctx["features"]["share_cap_eval"] = _calc_eval_axis(
        basic_raw["share_cap_value"], _get_f("share_cap_min_limit"), _get_f("share_cap_max_limit"), _get_f("share_cap_ref_low"), _get_f("share_cap_ref_high")
    )
    ctx["features"]["stage_low_eval"] = _calc_eval_axis(
        basic_raw["stage_low_value"], _get_f("stage_low_min_limit"), _get_f("stage_low_max_limit"), _get_f("stage_low_ref_low"), _get_f("stage_low_ref_high")
    )
    ctx["features"]["mkt_cap_eval"] = _calc_eval_axis(
        basic_raw["mkt_cap_value"], _get_f("mkt_cap_min_limit"), _get_f("mkt_cap_max_limit"), _get_f("mkt_cap_ref_low"), _get_f("mkt_cap_ref_high")
    )

    # 更新 T01 的状态（回写）
    t01_failed = any([
        ctx["features"]["share_cap_eval"]["status"] == "failed",
        ctx["features"]["stage_low_eval"]["status"] == "failed",
        ctx["features"]["mkt_cap_eval"]["status"] == "failed"
    ])
    
    if t01_failed:
        pipeline_status["T01_基础评估"] = {"status": "failed", "reason": "基础评估触及关卡"}
    else:
        pipeline_status["T01_基础评估"] = {"status": "passed", "reason": "基础评估通过"}

    pipeline_status["T02_04_Backwrite_市值"] = {"status": "passed", "reason": f"市值回写 T01: {ctx['mkt_cap']:.2f}"}
    
    # ================= 列3：防伪检查 =================
    # T02_04 Verify D0x (用D0x后5天验证)
    x_days_val = int(p.get("verify_days_Sample_H", 5))
    pipeline_status["T02_04_Verify_D0x"] = verify_d0x(df, d0x_idx, d0x_low, x_days=x_days_val)

    # ================= 列1：主流程 (续) =================
    # T02_05 找异动 D3
    d3_idx = find_d3(df, d0x_idx, p)
                
    ctx["features"]["has_d3"] = (d3_idx is not None)
    if d3_idx is None:
        if p.get("strict_mode_S04_H", False):
            mark_failed("T02_05_找异动", "严格模式：未触发异动信号，中断")
            return _build_result(pipeline_status, ctx)
        # 宽容模式：用最后一个交易日兜底，继续算后续特征
        d3_idx = len(df) - 1
        pipeline_status["T02_05_找异动"] = {"status": "failed", "reason": "未触发D3信号，使用最后一天兜底"}
    else:
        pipeline_status["T02_05_找异动"] = {"status": "passed", "reason": f"找到 D3"}
    ctx.update({"D3_idx": d3_idx})

    # T02_05 Verify D3
    pipeline_status["T02_05_Verify_D3"] = verify_d3(df, d0x_idx, d3_idx, d0x_low)

    # T02_06 主升浪 T
    t_idx, rally_features = find_rally_t(df, d3_idx, p)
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
        sub_after_buy = df.loc[buy_idx:]
        max_close_after_buy = float(sub_after_buy['收盘'].max())
        max_close_idx = sub_after_buy['收盘'].idxmax()
        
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
        
        # 调用公式引擎进行评级
        final_grade = evaluate_rally_grades(raw_metrics, p)
        ctx["features"]["rally_A"] = final_grade
                    
    if t_idx is None:
        pipeline_status["T02_06_主升浪"] = {"status": "failed", "reason": "未找到达标主升浪"}
        ctx["features"]["rally_A"] = "未达标"
        t_idx = d3_idx # 兜底
    else:
        pipeline_status["T02_06_主升浪"] = {
            "status": "passed", 
            "reason": f"主升浪评级: {ctx['features'].get('rally_A', '未达标')}"
        }

    # T02_07 最佳买点
    buy_idx = t_idx - 1
    ctx["buy_idx"] = buy_idx
    pipeline_status["T02_07_最佳买点"] = {"status": "passed", "reason": f"确认 T-1 买点"}

    # ================= 列4：滚动统计 (T03) =================


    pd1_stats = calc_phase_stats(df, d1_idx, max(d1_idx, pd2_start-1))
    pd2_stats = calc_phase_stats(df, pd2_start, max(pd2_start, d2_idx))
    pd3_stats = calc_phase_stats(df, d2_idx+1, max(d2_idx+1, d0x_idx))
    ctx["features"].update({"PD1": pd1_stats, "PD2": pd2_stats, "PD3": pd3_stats})
    pipeline_status["T03_Roll_01_阶段特征"] = {"status": "passed", "reason": "阶段特征提取完成"}

    # 决策树规则生成 (动态读取特征列表)
    qlib_features_str = p.get("qlib_features_list", "x_ratio,y_change")
    qlib_features = [f.strip() for f in qlib_features_str.split(",") if f.strip()]
    cols_to_select = ['日期'] + [f for f in qlib_features if f != '日期']
    
    # 确保所选特征都在 df 中，避免 KeyError
    valid_cols = ['日期'] + [c for c in qlib_features if c in df.columns]
    df_ml = df.loc[d1_idx:, valid_cols].dropna()
    rules = train_decision_tree(df_ml, buy_idx, feature_names=qlib_features)
    ctx["rules_text"] = rules

    return _build_result(pipeline_status, ctx)

import numpy as np

def _convert_to_serializable(obj):
    """递归将 Numpy 类型转换为原生 Python 类型，防止 JSON 序列化失败"""
    if isinstance(obj, dict):
        return {k: _convert_to_serializable(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_convert_to_serializable(v) for v in obj]
    elif isinstance(obj, np.float64) or isinstance(obj, np.float32):
        return float(obj)
    elif isinstance(obj, np.int64) or isinstance(obj, np.int32):
        return int(obj)
    return obj

def _build_result(pipeline_status, ctx):
    """构建前端需要的最终返回结构"""
    is_success = pipeline_status.get("T02_06_主升浪", {}).get("status") == "passed"
    
    raw_result = {
        "success": is_success,
        "pipeline": pipeline_status,
        "rules": ctx.get("rules_text", "未提取到有效规则"),
        "features": ctx.get("features", {})
    }
    
    # 返回前进行净化
    return _convert_to_serializable(raw_result)
