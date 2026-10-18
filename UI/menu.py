import streamlit as st

def render_menu():
    if "page" not in st.session_state:
        st.session_state.page = "重点关注"

    with st.sidebar:
        st.markdown("### Marver_MVP")
        
        with st.expander("重点关注", expanded=(st.session_state.page == "实时看板")):
            if st.button("实时看板", icon=":material/star:", use_container_width=True, type="primary" if st.session_state.page == "实时看板" else "secondary"):
                st.session_state.page = "实时看板"
                st.rerun()
                
        with st.expander("策略研究", expanded=(st.session_state.page in ["案例输入", "参数提取", "前测预测"])):
            if st.button("案例输入", icon=":material/edit_document:", use_container_width=True, type="primary" if st.session_state.page == "案例输入" else "secondary"):
                st.session_state.page = "案例输入"
                st.rerun()
            if st.button("参数提取", icon=":material/tune:", use_container_width=True, type="primary" if st.session_state.page == "参数提取" else "secondary"):
                st.session_state.page = "参数提取"
                st.rerun()
            if st.button("前测预测", icon=":material/show_chart:", use_container_width=True, type="primary" if st.session_state.page == "前测预测" else "secondary"):
                st.session_state.page = "前测预测"
                st.rerun()
                
        with st.expander("参数管理", expanded=(st.session_state.page in ["评价准则", "策略总览"])):
            if st.button("评价准则", icon=":material/analytics:", use_container_width=True, type="primary" if st.session_state.page == "评价准则" else "secondary"):
                st.session_state.page = "评价准则"
                st.rerun()
            if st.button("策略总览", icon=":material/list_alt:", use_container_width=True, type="primary" if st.session_state.page == "策略总览" else "secondary"):
                st.session_state.page = "策略总览"
                st.rerun()
                
        with st.expander("系统设置", expanded=(st.session_state.page in ["数据导入", "其他设置"])):
            if st.button("数据导入", icon=":material/cloud_download:", use_container_width=True, type="primary" if st.session_state.page == "数据导入" else "secondary"):
                st.session_state.page = "数据导入"
                st.rerun()
            if st.button("其他设置", icon=":material/settings:", use_container_width=True, type="primary" if st.session_state.page == "其他设置" else "secondary"):
                st.session_state.page = "其他设置"
                st.rerun()
