import streamlit as st
import sys
import os

# 动态解析并加入项目根目录，以便 pages 下的文件能 import core 和 middleware
UI_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(UI_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if os.path.join(ROOT_DIR, "middleware") not in sys.path:
    sys.path.insert(0, os.path.join(ROOT_DIR, "middleware"))


st.set_page_config(
    page_title="Marver_MVP",
    page_icon=":chart_with_upwards_trend:",
    layout="wide",
)

# 精确对齐菜单项与下拉框的高度和间距
st.markdown("""
<style>
    /* 1. 清除导航容器的默认多余间距 */
    [data-testid="stSidebarNav"] ul {
        padding-top: 0px !important;
        margin-bottom: 0px !important;
    }
    [data-testid="stSidebarNav"] li {
        margin-bottom: 4px !important; /* 仅保留下拉框之间的微小间距 */
        padding: 0px !important;
    }
    
    /* 2. 核心：让 a 标签的 Padding 和 Selectbox 相同 */
    [data-testid="stSidebarNav"] a {
        padding: 6px 12px !important; /* 与 Streamlit selectbox 默认 padding 保持一致 */
        min-height: 38px !important;  /* 使用最小高度，而非死板的固定高度 */
        display: flex !important;
        align-items: center !important;
        border-radius: 8px !important; 
    }
    
    /* 3. 修正内部文字和图标所在 span 的高度 */
    [data-testid="stSidebarNav"] a span {
        line-height: 24px !important;
        font-size: 15px !important;
    }
    
    /* 4. 统一图标大小 */
    [data-testid="stSidebarNav"] a svg {
        width: 18px !important;
        height: 18px !important;
        margin-right: 12px !important;
    }
</style>
""", unsafe_allow_html=True)

# 使用 st.navigation 原生渲染（这次连外面的 div 框架都不去动它）
pg = st.navigation(
    [
        st.Page("pages/focusing.py", title="重点关注", icon=":material/dashboard:", default=True),
        st.Page("pages/showcase.py", title="回测研究", icon=":material/menu_book:"),
        st.Page("pages/examples.py", title="通用设置", icon=":material/code:"),
    ]
)
pg.run()

# 底部信息区（清理掉了原版的 Buy Me A Coffee 广告，保持干净）
with st.sidebar:
    st.markdown("---")
    st.caption("Marver MVP v0.1 | Powered by Streamlit")
