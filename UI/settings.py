import streamlit as st
from core import runner

def render():
    st.markdown("## ⚠️ 高级系统操作")
    st.warning("警告：以下操作涉及底层数据库写入，常规工作流请勿使用。")
    
    with st.form("advanced_db_write"):
        st.markdown("### 手动执行 SQL (极度危险)")
        sql_input = st.text_area("SQL 语句", "SELECT 1;")
        submitted = st.form_submit_button("确认执行写入")
        if submitted:
            res = runner.execute_task("advanced_db", sql=sql_input)
            if res["status"] == "success": st.success(res["msg"])
            else: st.error(res["msg"])
