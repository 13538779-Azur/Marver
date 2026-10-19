# -*- coding: utf-8 -*-
"""Streamlit 最小 demo：策略参数配置 + 结果展示

跑法：
    conda activate ~/Desktop/Marver/envs/main
    cd ~/Desktop/Marver/ui
    streamlit run app_demo.py
"""

import streamlit as st
import pandas as pd
import numpy as np


st.set_page_config(page_title="Marver Demo", layout="wide")
st.title("Marver · 策略配置 Demo")

# ========== 左侧：参数 ==========
with st.sidebar:
    st.header("策略参数")

    n_back = st.slider("回看天数 n_back", 20, 200, 60, step=5)
    share_max = st.number_input("股本上限（亿）", 0.0, 100.0, 12.0, step=0.5)
    mkt_cap_max = st.number_input("市值上限（亿）", 0.0, 500.0, 60.0, step=5.0)
    price_min = st.number_input("价格下限", 0.0, 50.0, 2.5, step=0.1)
    price_max = st.number_input("价格上限", 0.0, 200.0, 25.0, step=0.5)

    st.divider()
    st.caption(f"当前参数：n_back={n_back}, share_max={share_max}")


# ========== 右侧：结果 ==========
col1, col2, col3 = st.columns(3)
col1.metric("候选股数", "3198")
col2.metric("Normal", "1200")
col3.metric("Not_sat", "1559")

st.divider()

# 模拟一张结果表
np.random.seed(42)
df = pd.DataFrame({
    "代码": [f"{i:06d}" for i in range(1, 21)],
    "名称": [f"股票{i}" for i in range(1, 21)],
    "股本/亿": np.round(np.random.uniform(1, 20, 20), 2),
    "市值/亿": np.round(np.random.uniform(20, 200, 20), 2),
    "收盘价": np.round(np.random.uniform(2, 30, 20), 2),
    "分类": np.random.choice(["Normal", "R-C1", "R-C2", "Not_sat"], 20),
})

st.subheader("结果表")
st.dataframe(df, use_container_width=True)

# 一张图
st.subheader("散点图（模拟）")
st.scatter_chart(df, x="市值/亿", y="收盘价", color="分类")
