import streamlit as st
from streamlit_echarts import st_echarts

st.set_page_config(layout="wide")

# 1. 抄 StockPeers 的左右布局
left, right = st.columns([1, 2.5], gap="large")

with left:
    st.markdown("### 参数控制")
    stock = st.multiselect("选择股票", ["605179", "600127"], default=["605179"])
    st.button("运行分析", type="primary")

with right:
    st.markdown("### 分析结果")
    # 2. 抄 ECharts 的图表
    options = {
        "xAxis": {"type": "category", "data": ["Mon", "Tue", "Wed", "Thu", "Fri"]},
        "yAxis": {"type": "value"},
        "series": [{"data": [120, 200, 150, 80, 70], "type": "line", "smooth": True}]
    }
    st_echarts(options=options, height="400px")
