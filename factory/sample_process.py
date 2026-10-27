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

from infra.core import db_io
from factory.params.params_control import get_sample_process_params

from factory.calc.eval_axis import _calc_eval_axis
from infra.contracts.adapter_qlib import train_decision_tree
from factory.calc.anchors import find_d0x, find_d1, find_d2, find_d3_as_dh1
from factory.calc.rallies import find_all_rallies
from factory.calc.features import calc_phase_stats, calc_cumulative_return, calc_daily_probes, calc_refine_features
from factory.tags.abu_tags import scan_false_signals
from factory.calc.features import verify_d0x, verify_d3, verify_rally_threshold

def _get_zone(val, min_core, min_edge, max_core, max_edge):
    """判断数值属于 main / edge / adversarial"""
    if val is None: return "adversarial"
    if val < min_edge or val > max_edge: return "adversarial"
    if val < min_core or val > max_core: return "edge"
    return "main"

from factory.calc.rally_evaluator import evaluate_rally_grades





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
    ctx = {"rules_text": "", "features": {"adversarial_tags": []}}

    def mark_failed(step_key, reason):
        """标记某一步失败，并自动将其余 pending 标记为 skipped（如果是致命错误）"""
        pipeline_status[step_key] = {"status": "failed", "reason": reason}
        for k in pipeline_status:
            if pipeline_status[k]["status"] == "pending":
                pipeline_status[k] = {"status": "skipped", "reason": "前序失败或未执行"}

    # ================= 加载数据 =================
    sql = f"SELECT * FROM User_daily WHERE 代码 = '{code}' ORDER BY 日期 ASC"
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
    p = get_sample_process_params(strategy_id)
    df['TA20'] = df['换手率TR'].rolling(p.get("ta_window", 20)).mean()
    
    # 核心升级：数据加载后立刻调用字典生成器，为后续所有步骤提供 p_zone 和 v_dod_zone
    df = calc_daily_probes(df, p)
    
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

    # T02_04 Verify D0x：初验唯一阻断（创新低判定）
    lookback_val = int(p.get("n_back_low", 60))
    verify_result = verify_d0x(df, d0x_idx, lookback=lookback_val)
    ctx["features"]["verify_d0x"] = verify_result
    if verify_result["status_A"] == "passed":
        pipeline_status["T02_04_Verify_D0x"] = {"status": "passed", "reason": verify_result["reason_A"]}
        ctx["features"]["main_strategy_name_H"] = p.get("main_strategy_name_H", "v_reversal_base")
        ctx["features"]["sub_class_H"] = p.get("sub_class_H", "unknown")
    else:
        ctx["features"]["main_strategy_name_H"] = "to_be_research"
        mark_failed("T02_04_Verify_D0x", f"D0x 初验不通过：{verify_result['reason_A']} → to_be_research")
        return _build_result(pipeline_status, ctx)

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
    
    # T02_02 下行天数与 regime 划分
    drop_days_A = int(d0x_idx - d1_idx)
    ctx["features"]["drop_days_A"] = drop_days_A
    
    r_min_core = int(p.get("regime_main_min_core_H", 30))
    r_min_edge = int(p.get("regime_main_min_edge_H", 20))
    r_max_core = int(p.get("regime_main_max_core_H", 150))
    r_max_edge = int(p.get("regime_main_max_edge_H", 160))
    
    regime_A = _get_zone(drop_days_A, r_min_core, r_min_edge, r_max_core, r_max_edge)
    ctx["features"]["regime_A"] = regime_A
    if regime_A == "adversarial":
        ctx["features"]["adversarial_tags"].append("S02_regime")
    
    # 记录阶段 1：D1 -> D0x 跌幅
    ctx["features"]["cumulative_return_d1_to_d0x"] = calc_cumulative_return(df, d1_idx, d0x_idx)
    
    # 记录全局总涨幅：D0x -> 后续最高点
    max_idx_after_d0x = df.loc[d0x_idx:, '收盘'].idxmax()
    ctx["features"]["cumulative_return_total"] = calc_cumulative_return(df, d0x_idx, max_idx_after_d0x)
    ctx["features"]["total_gain_days"] = int(max_idx_after_d0x - d0x_idx + 1)

    # T02_03 找地量 D2 (A 规则主锚点 + B 规则 offset)
    d2_res = find_d2(df, d1_idx, d0x_idx, drop_days_A, p)
    if d2_res is None:
        if p.get("strict_mode_S03_H", False):
            mark_failed("T02_03_找地量", "严格模式：地量期数据不足，中断")
            return _build_result(pipeline_status, ctx)
        d2_idx = d1_idx
        d2_res = {"D2_idx": d2_idx, "pd2_length": 0, "n_used": 0, "pd3_length": 0, "D2_offset": None}
        pipeline_status["T02_03_找地量"] = {"status": "failed", "reason": "地量期数据不足，降级使用 D1"}
    else:
        d2_idx = d2_res["D2_idx"]
        pipeline_status["T02_03_找地量"] = {"status": "passed", "reason": f"找到 D2"}
    
    ctx.update({"D2_idx": d2_idx})
    for k, v in d2_res.items():
        if k != "D2_idx":
            ctx["features"][k] = v
            
    # S03 对抗边界判定 (D2_offset)
    d2_offset_val = d2_res.get("D2_offset")
    if d2_offset_val is not None:
        do_zone = _get_zone(d2_offset_val, int(p.get("d2_offset_min_core_H", 0)), int(p.get("d2_offset_min_edge_H", 0)), int(p.get("d2_offset_max_core_H", 10)), int(p.get("d2_offset_max_edge_H", 15)))
        ctx["features"]["d2_offset_zone_A"] = do_zone
        if do_zone == "adversarial":
            ctx["features"]["adversarial_tags"].append("S03_D2_offset")

    # T02_04 阶段切分
    n_pd2 = d2_res["pd2_length"]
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

    # T01 基础指标评估（4态边界）
    sc_zone = _get_zone(basic_raw["share_cap_value"], float(p.get("share_cap_min_edge_H", 0.5)), float(p.get("share_cap_min_core_H", 1.0)), float(p.get("share_cap_max_core_H", 50.0)), float(p.get("share_cap_max_edge_H", 60.0)))
    ctx["features"]["share_cap_zone_A"] = sc_zone
    if sc_zone == "adversarial": ctx["features"]["adversarial_tags"].append("T01_share_cap")

    sl_zone = _get_zone(basic_raw["stage_low_value"], float(p.get("stage_low_min_edge_H", 0.5)), float(p.get("stage_low_min_core_H", 1.0)), float(p.get("stage_low_max_core_H", 50.0)), float(p.get("stage_low_max_edge_H", 60.0)))
    ctx["features"]["stage_low_zone_A"] = sl_zone
    if sl_zone == "adversarial": ctx["features"]["adversarial_tags"].append("T01_stage_low")

    mc_zone = _get_zone(basic_raw["mkt_cap_value"], float(p.get("mkt_cap_min_edge_H", 0.5)), float(p.get("mkt_cap_min_core_H", 0.75)), float(p.get("mkt_cap_max_core_H", 240.0)), float(p.get("mkt_cap_max_edge_H", 300.0)))
    ctx["features"]["mkt_cap_zone_A"] = mc_zone
    if mc_zone == "adversarial": ctx["features"]["adversarial_tags"].append("T01_mkt_cap")

    # 更新 T01 的状态（回写）
    t01_failed = any([
        ctx["features"].get("share_cap_zone_A") == "adversarial",
        ctx["features"].get("stage_low_zone_A") == "adversarial",
        ctx["features"].get("mkt_cap_zone_A") == "adversarial"
    ])
    
    if t01_failed:
        pipeline_status["T01_基础评估"] = {"status": "failed", "reason": "基础评估触及关卡"}
    else:
        pipeline_status["T01_基础评估"] = {"status": "passed", "reason": "基础评估通过"}

    pipeline_status["T02_04_Backwrite_市值"] = {"status": "passed", "reason": f"市值回写 T01: {ctx['mkt_cap']:.2f}"}
    
    # ================= 列3：防伪检查 =================

    # ================= 列1：主流程 (续) =================
    # 先扫描主升浪找到 T，以便定义 [D0x, T] 区间
    all_scanned_rallies = find_all_rallies(df, p)
    valid_rallies = [r for r in all_scanned_rallies if r["t_idx"] > d0x_idx]
    rallies = [r for r in valid_rallies if verify_rally_threshold(r["gain"], p)]
    
    t_idx = None
    if rallies:
        best_rally = max(rallies, key=lambda x: x["gain"])
        t_idx = best_rally["t_idx"]
        ctx["T_idx"] = t_idx

    # T02_05 找信号日 D3 (上帝视角：次高点 DH1)
    if t_idx is not None:
        d3_idx, trigger_type, d3_days = find_d3_as_dh1(df, d0x_idx, t_idx, p)
    else:
        d3_idx, trigger_type, d3_days = None, "rule_not_found", None
    
    ctx["features"]["has_d3"] = (d3_idx is not None)
    ctx["features"]["d3_trigger_type"] = trigger_type
    ctx["features"]["d3_days_from_d0x"] = d3_days
    
    if d3_idx is None:
        ctx["features"]["D3_date_A"] = None
        ctx["features"]["d3_trigger_chg"] = None
        ctx["features"]["d3_trigger_ratio"] = None
        pipeline_status["T02_05_找异动"] = {"status": "failed", "reason": "rule_not_found"}
    else:
        # 补充计算 D3 当天的涨幅和量比
        d3_chg = (df.loc[d3_idx, '收盘'] / df.loc[d3_idx-1, '收盘'] - 1) * 100
        d3_ratio = df.loc[d3_idx, '换手率TR'] / df.loc[d3_idx, 'TA5'] if df.loc[d3_idx, 'TA5'] > 0 else 0
        
        ctx["features"]["D3_date_A"] = df.loc[d3_idx, '日期'].strftime('%Y-%m-%d') if hasattr(df.loc[d3_idx, '日期'], 'strftime') else str(df.loc[d3_idx, '日期'])
        ctx["features"]["d3_trigger_chg"] = round(d3_chg, 2)
        ctx["features"]["d3_trigger_ratio"] = round(d3_ratio, 2)
        # 相较于 D0x 的累计涨幅
        ctx["features"]["d3_cum_chg_from_d0x"] = calc_cumulative_return(df, d0x_idx, d3_idx)
        
        pipeline_status["T02_05_找异动"] = {"status": "passed", "reason": f"找到 D3 (DH1)，距底: {d3_days}天"}
    ctx.update({"D3_idx": d3_idx})
    
    # 记录阶段 2：D0x -> D3
    if d3_idx is not None:
        ctx["features"]["cumulative_return_d0x_to_d3"] = calc_cumulative_return(df, d0x_idx, d3_idx)
    else:
        ctx["features"]["cumulative_return_d0x_to_d3"] = None

    # 反向扫描反例
    false_signals = scan_false_signals(df, d1_idx, d0x_idx, p)
    import json
    ctx["features"]["false_signals_json"] = json.dumps(false_signals, ensure_ascii=False, default=_json_serial)

    # 16 精验：回扫 [D1, D3] 逐日特征
    refine_features = calc_refine_features(df, d1_idx, d3_idx, p)
    ctx["features"]["refine_features_json"] = json.dumps(refine_features, ensure_ascii=False, default=_json_serial)

    # T02_05 Verify D3 (保留原防线回查，后续交由 Round 3)
    if d3_idx is not None:
        pipeline_status["T02_05_Verify_D3"] = verify_d3(df, d0x_idx, d3_idx, d0x_low)
    else:
        pipeline_status["T02_05_Verify_D3"] = {"status": "skipped", "reason": "D3 未找到"}


    # T02_06 主升浪 T (多浪扫描)
    all_scanned_rallies = find_all_rallies(df, p)
    # 🚨 核心修复：主升浪必须发生在 D0x 之后，否则可能取到历史的浪
    valid_rallies = [r for r in all_scanned_rallies if r["t_idx"] > d0x_idx]
    # 使用 verifier 过滤出真主升浪 (>=25%)
    rallies = [r for r in valid_rallies if verify_rally_threshold(r["gain"], p)]
    
    if not rallies:
        pipeline_status["T02_06_主升浪"] = {"status": "failed", "reason": "未找到达标主升浪 (均为震荡)"}
        ctx["features"]["rally_A"] = "未达标"
        t_idx = d3_idx # 兜底
    else:
        pipeline_status["T02_06_主升浪"] = {
            "status": "passed", 
            "reason": f"发现 {len(rallies)} 段主升浪"
        }
        # 默认取涨幅最大的一浪作为前端KPI展示代表
        best_rally = max(rallies, key=lambda x: x["gain"])
        t_idx = best_rally["t_idx"]
        buy_idx = best_rally["buy_idx"]
        max_close_idx = best_rally["top_idx"]
        
        ctx["T_idx"] = t_idx
        
        # 核心指标
        ctx["features"]["rally_cum_gain"] = best_rally["gain"]
        ctx["features"]["rally_daily_avg"] = best_rally["daily_avg"]
        ctx["features"]["rally_days"] = best_rally["days"]
        
        # 记录阶段 4：买点 -> 主升浪顶
        ctx["features"]["cumulative_return_buy_to_top"] = calc_cumulative_return(df, buy_idx, max_close_idx)
        
        # 把所有的浪都存下来供 Qlib 使用 (用 JSON 字符串存储)
        import json
        ctx["features"]["all_rallies_json"] = json.dumps(rallies, ensure_ascii=False, default=_json_serial)
        
        # 【兼容旧逻辑】计算 D0x 到全局最高点的总累积涨幅
        d0x_close = float(df.loc[d0x_idx, '收盘'])
        max_close_after_d0x = float(df.loc[d0x_idx:, '收盘'].max())
        cumulative_return = (max_close_after_d0x / d0x_close - 1) * 100
        ctx["features"]["cumulative_return"] = round(cumulative_return, 2)
        
        # 计算主升浪区间（买入日 -> 最高点）的绝对最大回撤
        sub_peak_period = df.loc[buy_idx:max_close_idx, '收盘']
        if not sub_peak_period.empty:
            rolling_max = sub_peak_period.cummax()
            drawdown_series = (sub_peak_period / rolling_max - 1) * 100
            max_dd = drawdown_series.min()
        else:
            max_dd = 0.0
        ctx["features"]["max_dd"] = round(float(max_dd), 2)
        
        # 计算主升浪窗口内，<-5% 的暴跌天数
        window_n = best_rally["days"] # 直接使用整段主升浪的天数
        daily_returns = []
        drawdown_days = 0
        for k in range(t_idx, min(t_idx + window_n, len(df))):
            chg = (df.loc[k, '收盘'] / df.loc[k-1, '收盘'] - 1) * 100
            daily_returns.append(chg)
            if chg < -5.0:  # 用户要求的 < -5% 回撤天数
                drawdown_days += 1
                
        ctx["features"]["drawdown_days"] = drawdown_days
        ctx["features"]["rally_days"] = window_n
                
        single_day_drawdown = min(daily_returns) if daily_returns else 0.0
        
        # 构建传给公式引擎的 raw_metrics
        raw_metrics = {
            "cumulative_return": best_rally["gain"], # 用主升浪最大涨幅去撞评级
            "daily_avg": best_rally["daily_avg"],
            "single_day_drawdown": single_day_drawdown,
            "drawdown_days": drawdown_days
        }
        
        # 调用公式引擎进行评级
        final_grade = evaluate_rally_grades(raw_metrics, p)
        ctx["features"]["rally_A"] = final_grade
        pipeline_status["T02_06_主升浪"]["reason"] = f"最强主升浪评级: {final_grade} (共{len(rallies)}浪)"

    # T02_07 最佳买点 (D4 = T - 1)
    if d3_idx is None:
        # D3 为空，跳过 D4 找点，仅保留 T 的信息
        ctx["buy_idx"] = None
        ctx["features"]["D4_idx"] = None
        ctx["features"]["d3_to_d4_days"] = None
        ctx["features"]["D4_offset"] = None
        ctx["features"]["cumulative_return_d3_to_buy"] = None
        pipeline_status["T02_07_最佳买点"] = {"status": "skipped", "reason": "D3 为空，跳过 D4 寻找"}
    elif t_idx is None:
        # 理论上不会发生，主升浪没扫到，但 D3 存在
        ctx["buy_idx"] = None
        ctx["features"]["D4_idx"] = None
        ctx["features"]["d3_to_d4_days"] = None
        ctx["features"]["D4_offset"] = None
        ctx["features"]["cumulative_return_d3_to_buy"] = None
        pipeline_status["T02_07_最佳买点"] = {"status": "failed", "reason": "无主升浪，无法确定 T 日"}
    else:
        buy_idx = t_idx - 1
        ctx["buy_idx"] = buy_idx
        ctx["features"]["D4_idx"] = buy_idx
        
        d3_to_d4_days = buy_idx - d3_idx
        ctx["features"]["d3_to_d4_days"] = d3_to_d4_days
        ctx["features"]["D4_offset"] = max(0, d3_to_d4_days - 1)
        ctx["features"]["cumulative_return_d3_to_buy"] = calc_cumulative_return(df, d3_idx, buy_idx)
        pipeline_status["T02_07_最佳买点"] = {"status": "passed", "reason": f"确认 D4 买点 (T-1)"}
        
        # S05 对抗边界判定 (D4_offset)
        d4_off_val = ctx["features"].get("D4_offset")
        if d4_off_val is not None:
            d4_zone = _get_zone(d4_off_val, int(p.get("d4_offset_min_core_H", 0)), int(p.get("d4_offset_min_edge_H", 0)), int(p.get("d4_offset_max_core_H", 3)), int(p.get("d4_offset_max_edge_H", 5)))
            ctx["features"]["d4_offset_zone_A"] = d4_zone
            if d4_zone == "adversarial":
                ctx["features"]["adversarial_tags"].append("S05_D4_offset")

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

import numpy as np
import json

def _json_serial(obj):
    """JSON 序列化 numpy 类型兜底"""
    if isinstance(obj, (np.bool_, bool)):
        return bool(obj)
    if isinstance(obj, (np.integer, np.int64, np.int32)):
        return int(obj)
    if isinstance(obj, (np.floating, np.float64, np.float32)):
        return float(obj)
    if isinstance(obj, np.ndarray):
        return obj.tolist()
    return str(obj)


def _convert_to_serializable(obj):
    """递归将 Numpy / NaN 类型转换为原生 Python 类型，防止 JSON 序列化失败"""
    if isinstance(obj, dict):
        return {k: _convert_to_serializable(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [_convert_to_serializable(v) for v in obj]
    elif isinstance(obj, (np.float64, np.float32, float)):
        # 🚨 核心修复：拦截 NaN 和 Infinity
        import math
        if math.isnan(obj) or math.isinf(obj):
            return None
        return float(obj)
    elif isinstance(obj, (np.int64, np.int32)):
        return int(obj)
    elif isinstance(obj, (np.bool_, bool)):
        return bool(obj)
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