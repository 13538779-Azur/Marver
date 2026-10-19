# -*- coding: utf-8 -*-
"""Marver 数据浏览器"""

import streamlit as st
import pandas as pd

st.set_page_config(page_title="Marver", layout="wide")
st.title("Marver")

@st.cache_data(ttl=60)
def load():
    from infrastructure.core.loader import query
    return query("SELECT * FROM `User_base`", as_df=True)

df = load()

tab1, tab2 = st.tabs(["数据表", "收益分布"])

# ═══════════════════════════════════════════
# Tab 1：数据表
# ═══════════════════════════════════════════
with tab1:
    st.caption(f"共 {len(df)} 行 / {len(df.columns)} 列")

    with st.sidebar:
        st.header("筛选")
        cum_min = st.number_input("Cum_t01 ≥", value=0.0, step=10.0)
        eva2 = st.multiselect(
            "Eva_t02",
            options=sorted(df["Eva_t02"].dropna().unique().tolist()),
            default=[],
        )
        eva1 = st.multiselect(
            "Eva_t01",
            options=sorted(df["Eva_t01"].dropna().unique().tolist()),
            default=[],
        )
        cols = st.multiselect(
            "显示列",
            options=df.columns.tolist(),
            default=["code", "Eva_t01", "Eva_t02", "n_t02",
                     "Cum_t01", "Cum_featurecode_t01", "Cum_feature_class_t01"],
        )

    f = df.copy()
    if "Cum_t01" in f.columns:
        f = f[f["Cum_t01"].fillna(-1) >= cum_min]
    if eva2:
        f = f[f["Eva_t02"].isin(eva2)]
    if eva1:
        f = f[f["Eva_t01"].isin(eva1)]

    st.caption(f"筛选后 {len(f)} 行")
    st.dataframe(f[cols] if cols else f, use_container_width=True, height=700)

# ═══════════════════════════════════════════
# Tab 2：收益分布
# ═══════════════════════════════════════════
with tab2:
    from strategy.common.compare import compare

    col1, col2, col3 = st.columns([2, 1, 1])
    with col1:
        group_field = st.selectbox(
            "分组字段",
            options=["Eva_t01", "Eva_t02", "Cum_featurecode_t01",
                     "Cum_feature_class_t01"],
        )
    with col2:
        cum_min2 = st.number_input("收益过滤 Cum_t01 ≥", value=0.0, step=10.0,
                                   key="cum2")
    with col3:
        aux_field = st.selectbox("辅助字段", options=["Cum_Dv_t01", "None"])

    # A1 拆分开关（只在 Cum_featurecode_t01 时可用）
    is_code_group = (group_field == "Cum_featurecode_t01")
    c1, c2 = st.columns([1, 1])
    with c1:
        a1_split = st.checkbox("A1 二级拆分", value=False,
                               disabled=not is_code_group)
    with c2:
        a1_th = st.number_input("A1 阈值", value=3, min_value=2, max_value=9,
                                step=1, disabled=not is_code_group)

    f2 = df.copy()
    if "Cum_t01" in f2.columns:
        f2 = f2[f2["Cum_t01"].fillna(-1) >= cum_min2]

    aux = None if aux_field == "None" else aux_field

    import io, contextlib
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        compare(f2, group_field=group_field, aux_field=aux,
                a1_split=a1_split, a1_threshold=int(a1_th))
    st.text(buf.getvalue())
