# -*- coding: utf-8 -*-
import streamlit as st
import pandas as pd
import datetime
import calendar

def st_date_select(label, available_dates, key="date_select"):
    if not available_dates:
        st.warning("没有可用的交易日数据")
        return None
        
    available_dates = sorted([pd.to_datetime(d).date() for d in available_dates])
    max_date = available_dates[-1]
    
    if f"{key}_year" not in st.session_state:
        st.session_state[f"{key}_year"] = max_date.year
        st.session_state[f"{key}_month"] = max_date.month
        st.session_state[f"{key}_selected"] = max_date
        st.session_state[f"{key}_expanded"] = False

    if not st.session_state[f"{key}_expanded"]:
        if st.session_state[f"{key}_selected"] not in available_dates:
            st.session_state[f"{key}_selected"] = available_dates[-1]
            
        st.markdown(f"**{label}**")
        if st.button(str(st.session_state[f"{key}_selected"]), key=f"{key}_open_btn", use_container_width=True):
            st.session_state[f"{key}_expanded"] = True
            st.rerun()
        return st.session_state[f"{key}_selected"].strftime('%Y-%m-%d')

    st.markdown(f"**{label}**")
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
        is_max_month = (st.session_state[f"{key}_year"] == max_date.year and st.session_state[f"{key}_month"] == max_date.month)
        if st.button("▶", key=f"{key}_next", use_container_width=True, disabled=is_max_month):
            m = st.session_state[f"{key}_month"] + 1
            y = st.session_state[f"{key}_year"]
            if m > 12: m = 1; y += 1
            st.session_state[f"{key}_month"] = m
            st.session_state[f"{key}_year"] = y
            st.rerun()

    y = st.session_state[f"{key}_year"]
    m = st.session_state[f"{key}_month"]
    _, days_in_month = calendar.monthrange(y, m)
    
    first_weekday = datetime.date(y, m, 1).weekday()
    if first_weekday >= 5: first_weekday = 0
        
    cols = st.columns(5)
    col_idx = first_weekday
    
    for d in range(1, days_in_month + 1):
        curr = datetime.date(y, m, d)
        if curr.weekday() >= 5: continue
            
        if col_idx == 0 and d != 1:
            cols = st.columns(5)
            
        with cols[col_idx]:
            is_available = curr in available_dates
            is_selected = (curr == st.session_state[f"{key}_selected"])
            
            if is_available:
                btn_type = "primary" if is_selected else "secondary"
                if st.button(str(d), key=f"{key}_btn_{d}", type=btn_type, use_container_width=True):
                    st.session_state[f"{key}_selected"] = curr
                    st.session_state[f"{key}_expanded"] = False
                    st.rerun()
            else:
                st.button(str(d), key=f"{key}_btn_dis_{d}", disabled=True, use_container_width=True)
                
        col_idx = (col_idx + 1) % 5

    return st.session_state[f"{key}_selected"].strftime('%Y-%m-%d')
