import streamlit as st
from core import dataflow

def render():
    st.markdown("## 📂 策略总览 (历史记录)")
    runs = dataflow.list_available_results()
    if not runs:
        st.warning("暂无历史记录。请去「参数提取」跑一个后台任务。")
    else:
        selected_run = st.selectbox("选择历史任务", runs)
        if selected_run:
            df = dataflow.load_result_from_parquet(selected_run)
            if df is not None:
                st.markdown(f"### {selected_run} 结果明细")
                st.dataframe(df, use_container_width=True)
                
                rule_path = dataflow.RESULT_DIR / selected_run / "rules.txt"
                if rule_path.exists():
                    st.markdown("### 📝 机器提取的规则")
                    st.code(rule_path.read_text(encoding="utf-8"), language="text")
