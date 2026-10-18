import streamlit as st
import sys
import os

st.set_page_config(page_title="Marver_MVP", layout="wide")

# 提取当前详情状态
is_detail = st.session_state.get("show_detail", False)

# ==========================================
# 1. 全局统一四级文字体系（定义在顶层，全局生效）
# ==========================================
st.markdown("""
<style>
    /* 1级：页面标题 (与左侧菜单一致) */
    h1 { font-size: 1.15rem !important; font-weight: 600 !important; margin-top: 0 !important; margin-bottom: 0.8rem !important; line-height: 1.4 !important; }
    /* 2级：模块标题 */
    h2 { font-size: 1.0rem !important; font-weight: 600 !important; margin-top: 1rem !important; margin-bottom: 0.3rem !important; }
    /* 3级：小标题/表头 */
    h3 { font-size: 0.85rem !important; font-weight: 600 !important; margin-top: 0.8rem !important; margin-bottom: 0.2rem !important; }
    /* 4级：正文/说明文字 */
    p, .stMarkdown, label, li { font-size: 0.8rem !important; }
    
    .block-container { padding-top: 2rem !important; max-width: 95% !important; }
</style>
""", unsafe_allow_html=True)

# ==========================================
# 2. 动态布局样式
# ==========================================
if is_detail:
    st.markdown("""
    <style>
        /* A区收缩 */
        [data-testid="stSidebar"] { width: 60px !important; min-width: 60px !important; }
        [data-testid="stSidebar"] details > summary { display: none !important; }
        
        /* 隐形返回按钮：侧边栏整个变成点击热区 */
        [data-testid="stSidebar"] .stButton > button {
            opacity: 0 !important;
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 60px !important;
            height: 100vh !important;
            z-index: 9999 !important;
        }
        
        /* 隐藏 B区 按钮文字，只留热区 */
        [data-testid="stHorizontalBlock"] > [data-testid="column"]:nth-child(1) .stButton > button {
            opacity: 0 !important;
            height: 80vh !important;
        }
        
        /* 给 B区 右侧画一条极细的竖线 */
        .divider-line {
            border-right: 1px solid rgba(255, 255, 255, 0.1);
            height: 85vh;
            position: absolute;
            right: -15px; /* 微调贴合边界 */
            top: 0;
        }
        
        .block-container { padding-top: 1rem !important; max-width: 100% !important; padding-left: 0 !important;}
    </style>
    """, unsafe_allow_html=True)
else:
    st.markdown("""
    <style>
        [data-testid="stSidebar"] { width: 220px !important; min-width: 220px !important; }
    </style>
    """, unsafe_allow_html=True)

# 路径处理
UI_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(UI_DIR)
if ROOT_DIR not in sys.path: sys.path.insert(0, ROOT_DIR)
if os.path.join(ROOT_DIR, "middleware") not in sys.path: sys.path.insert(0, os.path.join(ROOT_DIR, "middleware"))
if UI_DIR not in sys.path: sys.path.insert(0, UI_DIR)

import workbench, extract, eval as eval_view, overview, settings
from menu import render_menu

# ==========================================
# A区：渲染左侧菜单
# ==========================================
if is_detail:
    with st.sidebar:
        # 这个按钮被 CSS 完全隐藏，但铺满了整个 60px 宽的侧边栏，随便点哪里都能返回
        if st.button("Back", key="btn_back_A"):
            st.session_state.show_detail = False
            st.rerun()
else:
    render_menu()

# ==========================================
# B区 和 C区
# ==========================================
page = st.session_state.get("page", "重点关注")

if is_detail and page == "案例输入":
    # 比例调整为 120px 宽
    col_b, col_c = st.columns([1.2, 10]) 
    
    with col_b:
        # 画出分隔线
        st.markdown('<div class="divider-line"></div>', unsafe_allow_html=True)
        # 透明返回按钮
        if st.button("Back", key="btn_back_B"):
            st.session_state.show_detail = False
            st.rerun()
            
    with col_c:
        # 外面包一层 div，左边距稍微推开一点，避免贴线
        st.markdown('<div style="padding-left: 20px;">', unsafe_allow_html=True)
        workbench.render_detail()
        st.markdown('</div>', unsafe_allow_html=True)

else:
    # 默认模式
    if page == "案例输入":
        workbench.render()
    elif page == "参数提取":
        extract.render()
    elif page == "评价准则":
        eval_view.render()
    elif page == "策略总览":
        overview.render()
    elif page == "其他设置":
        settings.render()
    elif page in ["实时看板", "前测预测", "数据导入"]:
        st.markdown(f"## 🚧 {page}")
        st.info("即将添加")
    else:
        st.markdown("## 👋 欢迎使用 Marver_MVP")
        st.info("请在左侧选择具体功能菜单。")
