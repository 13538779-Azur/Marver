# -*- coding: utf-8 -*-
"""Marver 主框架

跑法：
    conda activate ~/Desktop/Marver/envs/main
    cd ~/Desktop/Marver/ui
    streamlit run app.py
"""

import streamlit as st


st.set_page_config(
    page_title="Marver",
    page_icon="📊",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ============ 自定义 CSS（缩侧栏、底部等） ============
st.markdown("""
<style>
/* 顶栏（信息区） */
.marver-topbar {
    display: flex;
    align-items: center;
    padding: 8px 0 16px 0;
    border-bottom: 1px solid #30363d;
    margin-bottom: 20px;
}
.marver-logo {
    font-size: 22px;
    font-weight: bold;
    color: #6096D5;
}
.marver-version {
    margin-left: auto;
    color: #8b949e;
    font-size: 13px;
}
/* 底部 */
.marver-footer {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    padding: 8px 16px;
    background: #0d1117;
    border-top: 1px solid #30363d;
    color: #8b949e;
    font-size: 12px;
    z-index: 999;
}
</style>
""", unsafe_allow_html=True)


# ============ 侧栏：菜单 ============
MENU = {
    "E-Agent": None,
    "重点关注": ["实盘关注", "重点案例"],
    "回测研究": None,
    "实盘交易": ["VNPY 实盘", "定时任务", "报告", "持仓"],
    "策略管理": ["策略因子", "评价函数", "自带策略", "预测函数"],
    "系统设置": ["规则命名", "回测引擎", "数据导入"],
}


def render_menu():
    """侧栏菜单（内联展开式）。"""
    if "menu_open" not in st.session_state:
        st.session_state.menu_open = "E-Agent"
    if "page" not in st.session_state:
        st.session_state.page = "E-Agent"

    for top, subs in MENU.items():
        # 一级
        is_open = st.session_state.menu_open == top
        is_active = st.session_state.page == top
        marker = "▾" if is_open and subs else ("▸" if subs else "  ")

        if st.button(f"{marker} {top}", key=f"top_{top}",
                     use_container_width=True,
                     type="primary" if is_active else "secondary"):
            st.session_state.menu_open = top
            st.session_state.page = top
            st.rerun()

        # 二级（内联展开）
        if subs and is_open:
            for sub in subs:
                is_sub_active = st.session_state.page == sub
                if st.button(f"     {sub}", key=f"sub_{top}_{sub}",
                             use_container_width=True,
                             type="primary" if is_sub_active else "secondary"):
                    st.session_state.page = sub
                    st.rerun()


with st.sidebar:
    st.markdown("### Marver")
    st.divider()
    render_menu()
    st.divider()
    st.caption("会话列表（暂缓）")
    st.divider()
    col1, col2 = st.columns(2)
    with col1:
        st.caption("🌙 暗色")
    with col2:
        st.caption("v0.1.16")


# ============ 主内容区 ============
st.markdown(f"""
<div class="marver-topbar">
    <div class="marver-logo">Marver</div>
    <div class="marver-version">v0.1.16</div>
</div>
""", unsafe_allow_html=True)

# 路由
page = st.session_state.page
st.title(page)
st.caption(f"当前页面：{page}")
st.info("（页面占位，待实现）")
