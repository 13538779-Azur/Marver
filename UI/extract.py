import streamlit as st
from core import runner, dataflow
from learning.Sample.Params import get_params as get_sample_defaults

def render():
    with st.sidebar:
        st.divider()
        st.markdown("### 🧪 局部参数")
        defaults = get_sample_defaults()
        max_depth = st.slider("树深", 2, 6, value=defaults['max_depth'])
        min_samples_leaf = st.slider("叶节点样本", 1, 20, value=defaults['min_samples_leaf'])
        train_ratio = st.slider("训练集比例", 0.5, 0.9, value=defaults['train_ratio'], step=0.05)

    st.markdown("## 🧪 参数提取 & 策略定型")
    sample_p = {"max_depth": max_depth, "min_samples_leaf": min_samples_leaf, "train_ratio": train_ratio}

    col1, col2 = st.columns(2)
    with col1:
        if st.button("⚡ 刷新 (纯内存试算)", type="primary", use_container_width=True):
            res = runner.execute_task("refresh", params=sample_p)
            if res["status"] == "success":
                st.success("计算成功！(注: 当前可能为 Mock 数据)")
                st.markdown("### 📝 机器提取的 If-Else 规则")
                st.code(res["rules"], language="text")
                st.markdown("### 🎯 测试集概率分布")
                st.dataframe(res["df"], use_container_width=True)
            else: st.error(res["msg"])

    with col2:
        if st.button("🌙 后台跑批 (存明细到本地)", use_container_width=True):
            res = runner.execute_task("run_batch", params=sample_p)
            if res["status"] == "success": st.success(res["msg"])
            else: st.error(res["msg"])

    st.markdown("---")
    st.markdown("### 💾 定型操作")
    col3, col4 = st.columns(2)
    with col3:
        if st.button("💾 保存策略 (覆盖参数并留档)", use_container_width=True):
            res = runner.execute_task("save_strategy", params=sample_p)
            if res["status"] == "success": st.success(res["msg"])
            else: st.error(res["msg"])

    with col4:
        runs = dataflow.list_available_results()
        b_runs = [r for r in runs if r.startswith("B_")]
        selected_b = st.selectbox("选择要入库的跑批结果", ["无"] + b_runs)
        if selected_b != "无":
            if st.button(f"📥 保存结果 (将 {selected_b} 写入 MySQL)", use_container_width=True):
                res = runner.execute_task("save_result", run_id=selected_b)
                if res["status"] == "success": st.success(res["msg"])
                else: st.error(res["msg"])
