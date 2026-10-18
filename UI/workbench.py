import streamlit as st
import pandas as pd
import sys
import os

# 路径处理
UI_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(UI_DIR)
if ROOT_DIR not in sys.path: sys.path.insert(0, ROOT_DIR)

from learning.process_sample import run_single_stock_logic, DEFAULT_RULES

def render():
    st.markdown("## 案例输入 (样本固化工作台)")
    
    st.markdown("### 1. 目的与标签设定")
    col_profit, col_form = st.columns(2)
    with col_profit:
        st.session_state.profit_tags = st.multiselect(
            "收益标签", ["主升浪", "反弹", "震荡", "长牛"], 
            default=st.session_state.get("profit_tags", ["主升浪"])
        )
        st.number_input("目标收益 (%)", value=10.0, step=1.0)
    with col_form:
        st.session_state.form_tags = st.multiselect(
            "形态标签", ["底部回踩", "W底", "头肩底", "突破", "趋势中继"], 
            default=st.session_state.get("form_tags", ["底部回踩"])
        )
        st.text_input("关注指标", placeholder="如: CP偏离度")
        
    st.text_area("备注", placeholder="输入人工备注...", height=70)

    st.markdown("---")
    st.markdown("### 2. 形态定义与规则边界 (人工先验)")
    
    with st.expander("⚙️ 点击展开/收起 参数配置", expanded=False):
        col_t02, col_t04_a, col_t04_b = st.columns(3)
        
        with col_t02:
            st.markdown("**T02: 形态定义**")
            n_back_low = st.number_input("跌破 N 天新低", value=DEFAULT_RULES["n_back_low"], step=5)
            min_d1_gap = st.number_input("D1到D0x最小间隔(天)", value=DEFAULT_RULES["min_d1_gap"], step=5)
            pd2_length = st.number_input("地量期 PD2 长度", value=DEFAULT_RULES["pd2_length"], step=1)
            
        with col_t04_a:
            st.markdown("**T04: A类异动信号**")
            a_chg = st.number_input("单日涨幅阈值 (%)", value=DEFAULT_RULES["a_chg"], step=0.5)
            a_ratio_lo = st.number_input("量比下限", value=DEFAULT_RULES["a_ratio_lo"], step=0.1)
            a_ratio_hi = st.number_input("量比上限", value=DEFAULT_RULES["a_ratio_hi"], step=0.1)
            
        with col_t04_b:
            st.markdown("**T04: B类异动信号**")
            b_chg_3d = st.number_input("3日涨幅阈值 (%)", value=DEFAULT_RULES["b_chg_3d"], step=0.5)
            b_ratio_lo = st.number_input("3日量比下限", value=DEFAULT_RULES["b_ratio_lo"], step=0.1)
            b_ratio_hi = st.number_input("3日量比上限", value=DEFAULT_RULES["b_ratio_hi"], step=0.1)

        st.markdown("**T04: 主升浪与验证**")
        col_rally, col_verify = st.columns(2)
        with col_rally:
            rally_3d = st.number_input("3日累积涨幅 (%)", value=DEFAULT_RULES["rally_3d"], step=1.0)
            rally_5d = st.number_input("5日累积涨幅 (%)", value=DEFAULT_RULES["rally_5d"], step=1.0)
            rally_7d = st.number_input("7日累积涨幅 (%)", value=DEFAULT_RULES["rally_7d"], step=1.0)
        with col_verify:
            x_days = st.number_input("防伪观察期 (天)", value=DEFAULT_RULES["x_days"], step=1)
            target_return = st.number_input("目标收益验证 (%)", value=DEFAULT_RULES["target_return"], step=1.0)
            hold_days = st.number_input("验证持有天数", value=DEFAULT_RULES["hold_days"], step=1)

    st.markdown("---")
    st.markdown("### 3. 批量输入股票代码 (回车换行)")
    codes_input = st.text_area("股票池", value="605179\n600127\n601086", height=150, label_visibility="collapsed")
    
    st.markdown("### 4. 运行样本提取 (T02 ~ T04 验证与固化)")
    if st.button("🚀 开始提取并生成样本", type="primary", use_container_width=True):
        codes = [c.strip() for c in codes_input.split('\n') if c.strip()]
        if not codes:
            st.warning("请输入至少一个股票代码")
            return
            
        current_rules = {
            "n_back_low": n_back_low,
            "min_d1_gap": min_d1_gap,
            "pd2_length": pd2_length,
            "a_chg": a_chg, "a_ratio_lo": a_ratio_lo, "a_ratio_hi": a_ratio_hi,
            "b_chg_3d": b_chg_3d, "b_ratio_lo": b_ratio_lo, "b_ratio_hi": b_ratio_hi,
            "x_days": x_days,
            "limit_up_th": 9.8,
            "rally_3d": rally_3d, "rally_5d": rally_5d, "rally_7d": rally_7d,
            "target_return": target_return, "hold_days": hold_days
        }
        
        # 占位符，用于实时更新状态
        status_placeholder = st.empty()
        st.markdown("### 📊 处理结果摘要")
        results_placeholder = st.empty()
        
        results_data = []
        
        for code in codes:
            # 更新页面状态，告诉用户正在处理哪只
            status_placeholder.info(f"⏳ 正在处理: {code}... (详细过程请查看运行终端)")
            
            try:
                # 调用底层（底层会通过 print 输出到终端）
                success = run_single_stock_logic(code, rules=current_rules)
                results_data.append({"code": code, "status": "✅ 成功" if success else "❌ 失败 (未通过形态验证)"})
            except Exception as e:
                results_data.append({"code": code, "status": f"❌ 异常: {e}"})
                
            # 每跑完一只，实时刷新汇总表格
            results_placeholder.dataframe(pd.DataFrame(results_data), use_container_width=True)
            
        status_placeholder.success("✅ 批量处理完成！")
