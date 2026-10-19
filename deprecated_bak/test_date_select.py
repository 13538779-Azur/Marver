import streamlit as st
import pandas as pd
import datetime
import calendar

def st_date_select(label, available_dates, key="date_select"):
    if not available_dates:
        st.warning("没有可用的交易日数据")
        return None
        
    available_dates = [pd.to_datetime(d).date() for d in available_dates]
    max_date = max(available_dates)
    
    min_date = min(available_dates)
    max_date = max(available_dates)
    
    if f"{key}_year" not in st.session_state:
        st.session_state[f"{key}_year"] = max_date.year
        st.session_state[f"{key}_month"] = max_date.month
        st.session_state[f"{key}_selected"] = max_date
        
    # 判断是否到达最后一个月（仅用于锁定右箭头）
    is_max_month = (st.session_state[f"{key}_year"] == max_date.year and st.session_state[f"{key}_month"] == max_date.month)
    
    st.markdown(f"**{label}**")
    
    # --- 顶栏：年 / 月 ---
    col1, col2, col3 = st.columns([1, 2, 1])
    with col1:
        if st.button("◀", key=f"{key}_prev", use_container_width=True):
            m = st.session_state[f"{key}_month"] - 1
            y = st.session_state[f"{key}_year"]
            if m < 1: m = 12; y -= 1
            st.session_state[f"{key}_month"] = m
            st.session_state[f"{key}_year"] = y
            st.rerun()
    with col2:
        st.write(f"**{st.session_state[f'{key}_year']}-{st.session_state[f'{key}_month']:02d}**")
    with col3:
        if st.button("▶", key=f"{key}_next", use_container_width=True, disabled=is_max_month):
            m = st.session_state[f"{key}_month"] + 1
            y = st.session_state[f"{key}_year"]
            if m > 12: m = 1; y += 1
            st.session_state[f"{key}_month"] = m
            st.session_state[f"{key}_year"] = y
            st.rerun()

    # --- 渲染日期区 ---
    y = st.session_state[f"{key}_year"]
    m = st.session_state[f"{key}_month"]
    _, days_in_month = calendar.monthrange(y, m)
    
    # 确定1号是星期几 (0=周一, 4=周五, 5=周六, 6=周日)
    first_weekday = datetime.date(y, m, 1).weekday()
    # 如果1号是周末，由于不显示周末，直接从周一开始排（即0）
    if first_weekday >= 5:
        first_weekday = 0
        
    cols = st.columns(5)
    col_idx = first_weekday
    
    for d in range(1, days_in_month + 1):
        curr = datetime.date(y, m, d)
        
        # 周末不显示，直接跳过，不占用列空间
        if curr.weekday() >= 5:
            continue
            
        # 如果列指针归零（说明到周五了，或者是一开始），新开一行
        if col_idx == 0 and d != 1:
            cols = st.columns(5)
            
        with cols[col_idx]:
            is_available = curr in available_dates
            is_selected = (curr == st.session_state[f"{key}_selected"])
            
            if is_available:
                btn_type = "primary" if is_selected else "secondary"
                if st.button(str(d), key=f"{key}_btn_{d}", type=btn_type, use_container_width=True):
                    st.session_state[f"{key}_selected"] = curr
                    st.rerun()
            else:
                # 如果这一天在工作日里，但不在 available_dates 中（停牌），那就用灰色按钮占位
                st.button(str(d), key=f"{key}_btn_dis_{d}", disabled=True, use_container_width=True)
                
        # 指向下一个格子
        col_idx = (col_idx + 1) % 5

    return st.session_state[f"{key}_selected"].strftime('%Y-%m-%d')

# ==========================================
# 独立验收界面
# ==========================================
st.set_page_config(layout="wide")
st.title(":material/calendar_month: `st.date_select` (精准对齐版)")

raw_dates = pd.date_range(start="2026-09-01", end="2026-09-30")
available_trades = [
    d.date() for d in raw_dates 
    if d.weekday() < 5 and d.day not in [5, 12, 23]
]

with st.sidebar:
    st.title(":material/filter_alt: Sample Stock")
    selected_start = st_date_select("窗口期 start", available_trades, key="start_picker")

st.success(f"✅ 当前选中的日期: **{selected_start}**")
