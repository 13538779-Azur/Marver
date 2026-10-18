# -*- coding: utf-8 -*-
"""Streamlit 策略定义 Demo

跑法：
    streamlit run app_strategy.py
"""

import streamlit as st
import pandas as pd


st.set_page_config(page_title="Marver · 策略定义", layout="wide")
st.title("Marver · 策略定义")

# ========== 左侧：策略树 ==========
with st.sidebar:
    st.header("策略树")

    with st.expander("S01 基础选股", expanded=True):
        st.markdown("- S01_低价小盘股_261001")
        st.markdown("- S01_高换手_261002")
        st.markdown("- + 新建")

    with st.expander("S02 条件选股"):
        st.markdown("- （空）")

    st.markdown("**+**")


# ========== 中间：策略定义 ==========
col1, col2 = st.columns([2, 1])

with col1:
    st.subheader("策略定义")

    # 命名
    strategy_id = st.text_input("策略 ID", "S01_低价小盘股_261001", disabled=True)
    intent = st.text_input("意图", "低价小盘股")
    scene = st.text_area("适用场景", "主板，市值 50 亿以下，非 ST")

    st.divider()

    # 因子库
    st.markdown("**因子库（拖选）**")
    all_factors = ["C1 股本", "C2 市值", "C3 收盘价",
                   "R_C1 股本放宽", "R_C2 市值放宽", "R_C3 收盘价放宽",
                   "C3_Pre 窗口期"]
    selected = st.multiselect("选择因子", all_factors,
                              default=["C1 股本", "C2 市值", "C3 收盘价"])

    st.divider()

    # 逻辑关系（文本，Streamlit 不能可视化）
    st.markdown("**逻辑关系**")
    logic = st.text_area("布尔表达式",
                         "C1 AND C2 AND C3",
                         help="支持 AND / OR / NOT / 括号")

    st.divider()

    # 阈值设定（表格直接编辑）
    st.markdown("**阈值设定**")
    df_threshold = pd.DataFrame({
        "因子": ["C1 股本", "C2 市值", "C3 收盘价"],
        "标的物": ["share", "mkt_cap", "close"],
        "左开闭": ["[", "[", "("],
        "下限": [None, None, 2.5],
        "上限": [12.0, 60.0, 25.0],
        "右开闭": ["]", "]", ")"],
    })
    edited = st.data_editor(df_threshold, use_container_width=True,
                            num_rows="dynamic")

with col2:
    st.subheader("预览")
    st.markdown("**命名**")
    st.code(f"{strategy_id}\n{intent}")

    st.markdown("**因子**")
    for f in selected:
        st.markdown(f"- {f}")

    st.markdown("**逻辑**")
    st.code(logic)

    st.markdown("**阈值**")
    st.dataframe(edited, use_container_width=True)

st.divider()
if st.button("保存策略", type="primary"):
    st.success("（demo，未真存库）")
