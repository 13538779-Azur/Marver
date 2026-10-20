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
from sklearn.tree import DecisionTreeClassifier, export_text

_current_dir = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(os.path.dirname(_current_dir))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from infrastructure.core import db_io
from Strategies.params_control import get_sampleinput_params
from Strategies.pipeline.sample_input_evaluate import evaluate_basic


def _calc_eval_axis(value, min_limit, max_limit, ref_low, ref_high):
    """计算数轴的状态与区间"""
    if value is None: return {"value": 0, "status": "failed", "reason": "无数据"}
    
    if min_limit is not None and value < float(min_limit):
        return {"value": value, "status": "failed", "reason": "超下限"}
    if max_limit is not None and value > float(max_limit):
        return {"value": value, "status": "failed", "reason": "超上限"}
        
    if ref_low is not None and ref_high is not None:
        if float(ref_low) <= value <= float(ref_high):
            return {"value": value, "status": "passed", "reason": "合理区间"}
    elif ref_low is not None:
        if value >= float(ref_low):
            return {"value": value, "status": "passed", "reason": "合理区间"}
    elif ref_high is not None:
        if value <= float(ref_high):
            return {"value": value, "status": "passed", "reason": "合理区间"}
            
    return {"value": value, "status": "relaxed", "reason": "边缘值"}

def run_single_stock_logic(code="605179", start_date="2026-06-29", end_date="2026-10-19", rules=None):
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
    df['x_ratio'] = (df['换手率TR'] / df['TA5']).round(2)
    df['y_change'] = (df['收盘'].pct_change() * 100).round(2)
    p = get_sampleinput_params()
    df['TA20'] = df['换手率TR'].rolling(p["ta_window"]).mean()
    
    pipeline_status["T01_基础评估"] = {"status": "passed", "reason": "基础数据加载成功"}

    # ================= 列1：主流程 =================
    start_dt = pd.to_datetime(start_date)
    end_dt = pd.to_datetime(end_date)
    df_scope = df[(df['日期'] >= start_dt) & (df['日期'] <= end_dt)]
    
    if df_scope.empty:
        mark_failed("T02_01_寻底", "区间内无数据")
        return _build_result(pipeline_status, ctx)
        
    # T02_01 寻底 D0x
    d0x_idx = df_scope['最低'].idxmin()
    d0x_low = df.loc[d0x_idx, '最低']
    ctx.update({"D0x_idx": d0x_idx, "D0x_low": d0x_low})
    pipeline_status["T02_01_寻底"] = {"status": "passed", "reason": f"找到 D0x"}

    # T02_02 找拐点 D1
    d1_idx = None
    for i in range(d0x_idx, 0, -1):
        if pd.notna(df.loc[i, 'MA60']) and pd.notna(df.loc[i-1, 'MA60']):
            if df.loc[i, 'MA60'] >= df.loc[i-1, 'MA60']:
                d1_idx = i
                break
    if d1_idx is None:
        mark_failed("T02_02_找拐点", "未找到 MA60 拐点")
        return _build_result(pipeline_status, ctx)
    ctx.update({"D1_idx": d1_idx})
    pipeline_status["T02_02_找拐点"] = {"status": "passed", "reason": f"找到 D1"}

    # T02_03 找地量 D2
    seg = df.loc[d1_idx:d0x_idx, 'TA20'].dropna()
    if seg.empty:
        mark_failed("T02_03_找地量", "地量期数据不足")
        return _build_result(pipeline_status, ctx)
    d2_idx = seg.idxmin()
    ctx.update({"D2_idx": d2_idx})
    pipeline_status["T02_03_找地量"] = {"status": "passed", "reason": f"找到 D2"}

    # T02_04 阶段切分
    n_pd2 = p["pd2_length"] 
    pd2_start = max(d1_idx, d2_idx - n_pd2 + 1)
    ctx["pd2_start"] = pd2_start
    pipeline_status["T02_04_阶段切分"] = {"status": "passed", "reason": "PD1/PD2/PD3 区间划定"}

    # ================= 列2：回写动作（T01 基础评估） =================
    p = get_sampleinput_params()
    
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
    x_days = 5
    window_end = min(d0x_idx + x_days, len(df) - 1)
    if df.loc[d0x_idx:window_end, '最低'].min() < d0x_low:
        pipeline_status["T02_04_Verify_D0x"] = {"status": "failed", "reason": "D0x被后续跌破，疑似假底"}
        # 这里不直接 return，继续往下跑收集反例
    else:
        pipeline_status["T02_04_Verify_D0x"] = {"status": "passed", "reason": "防线守住"}

    # ================= 列1：主流程 (续) =================
    # T02_05 找异动 D3
    d3_idx = None
    for i in range(d0x_idx + 1, len(df)):
        chg = (df.loc[i, '收盘'] / df.loc[i-1, '收盘'] - 1) * 100
        ratio = df.loc[i, '换手率TR'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
        if chg > p["a_chg"] and p["a_ratio_lo"] < ratio < p["a_ratio_hi"]:
            d3_idx = i; break
        if i - 3 >= 0:
            chg_3d = (df.loc[i, '收盘'] / df.loc[i-3, '收盘'] - 1) * 100
            ratio_b = df.loc[i, 'TA3'] / df.loc[i, 'TA5'] if df.loc[i, 'TA5'] > 0 else 0
            if chg_3d > p["b_chg_3d"] and p["b_ratio_lo"] < ratio_b < p["b_ratio_hi"]:
                d3_idx = i; break
                
    if d3_idx is None:
        mark_failed("T02_05_找异动", "未触发D3信号")
        return _build_result(pipeline_status, ctx)
    ctx.update({"D3_idx": d3_idx})
    pipeline_status["T02_05_找异动"] = {"status": "passed", "reason": f"找到 D3"}

    # T02_05 Verify D3 (D3是否跌破D0x)
    # 简化逻辑：看防伪窗口内最低价
    if df.loc[d0x_idx:d3_idx, '最低'].min() < d0x_low:
        pipeline_status["T02_05_Verify_D3"] = {"status": "failed", "reason": "D3期间跌破D0x"}
    else:
        pipeline_status["T02_05_Verify_D3"] = {"status": "passed", "reason": "D3防线未破"}

    # T02_06 主升浪 T (新逻辑：首板 + 3天累积涨幅校验 + 辅助特征提取)
    # 从统一的 params_control 读取策略专属参数
    p = get_sampleinput_params()
    min_cum_gain = float(p["rally_min_cum_gain"])
    window_n = int(p["rally_window_n"])
    
    t_idx = None
    for i in range(d3_idx + 1, len(df)):
        close = df.loc[i, '收盘']
        high = df.loc[i, '最高']
        prev_close = df.loc[i-1, '收盘']
        chg_pct = (close / prev_close - 1) * 100
        is_limit_up = (close == high) and (chg_pct >= 9.8)
        
        if is_limit_up:
            # 确保数据长度足够覆盖 N 天
            if i + window_n - 1 < len(df):
                base_close = df.loc[i-1, '收盘']
                end_close = df.loc[i + window_n - 1, '收盘']
                actual_cum_gain = (end_close / base_close - 1) * 100
                
                if actual_cum_gain >= min_cum_gain:
                    # 达标！确认为 T 日
                    t_idx = i
                    ctx["T_idx"] = i
                    
                    # 计算辅助特征
                    actual_daily_avg = actual_cum_gain / window_n
                    daily_returns = []
                    for k in range(window_n):
                        p = df.loc[i+k, '收盘']
                        prev_p = df.loc[i+k-1, '收盘']
                        daily_returns.append((p / prev_p - 1) * 100)
                    actual_min_gain = min(daily_returns)
                    
                    # 存入 ctx 特征
                    if "features" not in ctx: ctx["features"] = {}
                    ctx["features"]["rally_cum_gain"] = round(actual_cum_gain, 2)
                    ctx["features"]["rally_daily_avg"] = round(actual_daily_avg, 2)
                    ctx["features"]["rally_min_gain"] = round(actual_min_gain, 2)
                    break
                    
    if t_idx is None:
        mark_failed("T02_06_主升浪", "未找到达标主升浪（可能仅为震荡上行）")
        return _build_result(pipeline_status, ctx)
    
    pipeline_status["T02_06_主升浪"] = {
        "status": "passed", 
        "reason": f"通过主升浪校验 (3日累涨: {ctx['features']['rally_cum_gain']}%)"
    }

    # T02_07 最佳买点
    buy_idx = t_idx - 1
    ctx["buy_idx"] = buy_idx
    pipeline_status["T02_07_最佳买点"] = {"status": "passed", "reason": f"确认 T-1 买点"}

    # ================= 列4：滚动统计 (T03) =================
    def calc_stats(start_i, end_i):
        if start_i > end_i: return {"len":0, "mean":0, "var":0}
        sub = df.loc[start_i:end_i]
        return {"len":len(sub), "mean":sub['换手率TR'].mean(), "var":sub['换手率TR'].var()}

    pd1_stats = calc_stats(d1_idx, pd2_start-1)
    pd2_stats = calc_stats(pd2_start, d2_idx)
    pd3_stats = calc_stats(d2_idx+1, d0x_idx)
    ctx["features"].update({"PD1": pd1_stats, "PD2": pd2_stats, "PD3": pd3_stats})
    pipeline_status["T03_Roll_01_阶段特征"] = {"status": "passed", "reason": "阶段特征提取完成"}

    # 决策树规则生成
    df_ml = df.loc[d1_idx:, ['日期', 'x_ratio', 'y_change']].dropna()
    df_ml['label_buy'] = 0
    if buy_idx in df_ml.index:
        df_ml.loc[buy_idx, 'label_buy'] = 1
    
    if len(df_ml) > 10 and df_ml['label_buy'].sum() > 0:
        X = df_ml[['x_ratio', 'y_change']]
        y = df_ml['label_buy']
        clf = DecisionTreeClassifier(max_depth=3, class_weight='balanced', random_state=42)
        clf.fit(X, y)
        ctx["rules_text"] = export_text(clf, feature_names=['x_ratio', 'y_change'], decimals=3)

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
