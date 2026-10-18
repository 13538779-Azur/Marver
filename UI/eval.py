import streamlit as st
from core import db_io

def render():
    st.markdown("## ⚙️ 评价准则 (全局)")
    st.info("所有沙盒与回测必须遵守的底层阈值。数据直接与 MySQL 联动。")

    PROFILE_EVAL = "Global_Eval"
    try:
        db_params = db_io.load_params(PROFILE_EVAL)
    except Exception as e:
        st.error(f"读取数据库参数失败: {e}")
        db_params = {}

    def get_val(key, default):
        if key in db_params and db_params[key] is not None:
            v = db_params[key]
            if v == "None": return default
            try: return float(v)
            except: return default
        return default

    def get_neg_val(key, default=0.0):
        val = get_val(key, default)
        return -abs(val) if val != 0 else 0.0

    st.markdown("### 1. 阶段收益标准")
    stage_S = st.number_input("S 级下限 (%)", value=get_val('stage_S', 50.0), step=1.0)
    stage_A = st.number_input("A 级下限 (%)", value=get_val('stage_A', 30.0), step=1.0)
    stage_B = st.number_input("B 级下限 (%)", value=get_val('stage_B', 10.0), step=1.0)
    stage_C = st.number_input("C 级下限 (%)", value=get_val('stage_C', 0.0), step=1.0)
    
    stage_max_dd = st.number_input("最大回撤限制 (%) [可选, 0为不限制]", value=get_neg_val('stage_max_dd'), step=0.1)
    stage_daily_ret = st.number_input("日均涨幅下限 (%) [可选]", value=get_val('stage_daily_ret', 0.0), step=0.1)
    stage_daily_period = st.number_input("日均涨幅周期 [可选]", value=int(get_val('stage_daily_period', 0)), step=1)

    st.markdown("### 2. 日线收益标准")
    col_s, col_chk_s = st.columns([3, 1])
    with col_s:
        st.markdown("<div style='padding-top: 10px;'><b>S 级 (涨停)</b>：>9.8%，且 收盘=最高</div>", unsafe_allow_html=True)
    with col_chk_s:
        db_up = db_params.get('day_touch_limit_up', False)
        day_touch_up = st.checkbox("触及涨停", value=bool(int(db_up)) if str(db_up).isdigit() else False)
    
    day_A = st.number_input("A 级下限 (%)", value=get_val('day_A', 5.0), step=0.1)
    day_B = st.number_input("B 级下限 (%)", value=get_val('day_B', 2.5), step=0.1)
    day_C = st.number_input("C 级下限 (%)", value=get_val('day_C', 0.0), step=0.1)
    day_D = st.number_input("D 级下限 (%)", value=get_val('day_D', -2.5), step=0.1)
    day_E = st.number_input("E 级下限 (%)", value=get_val('day_E', -5.0), step=0.1)
    
    col_f, col_chk_f = st.columns([3, 1])
    with col_f:
        st.markdown("<div style='padding-top: 10px;'><b>F 级 (跌停)</b>：<-9.8%，且 收盘=最低</div>", unsafe_allow_html=True)
    with col_chk_f:
        db_dn = db_params.get('day_touch_limit_down', False)
        day_touch_down = st.checkbox("触及跌停", value=bool(int(db_dn)) if str(db_dn).isdigit() else False)

    day_max_dd = st.number_input("日线最大回撤限制 (%) [可选, 0为不限制]", value=get_neg_val('day_max_dd'), step=0.1)
    day_daily_ret = st.number_input("日线日均涨幅下限 (%) [可选]", value=get_val('day_daily_ret', 0.0), step=0.1)

    st.markdown("### 3. 概率门槛")
    prob_threshold = st.number_input("发生概率要求 (%) [可选]", value=get_val('prob_threshold', 0.0), step=1.0)

    st.markdown("---")
    if st.button("💾 保存全局评价准则", type="primary", use_container_width=True):
        final_stage_dd = -abs(stage_max_dd) if stage_max_dd != 0.0 else None
        final_day_dd = -abs(day_max_dd) if day_max_dd != 0.0 else None

        new_eval = {
            "stage_S": stage_S, "stage_A": stage_A, "stage_B": stage_B, "stage_C": stage_C,
            "stage_max_dd": final_stage_dd, 
            "stage_daily_ret": stage_daily_ret if stage_daily_ret != 0.0 else None,
            "stage_daily_period": stage_daily_period if stage_daily_period != 0 else None,
            "day_A": day_A, "day_B": day_B, "day_C": day_C, "day_D": day_D, "day_E": day_E,
            "day_touch_limit_up": day_touch_up, "day_touch_limit_down": day_touch_down,
            "day_max_dd": final_day_dd,
            "day_daily_ret": day_daily_ret if day_daily_ret != 0.0 else None,
            "prob_threshold": prob_threshold if prob_threshold != 0.0 else None,
        }
        
        try:
            for k, v in new_eval.items():
                if isinstance(v, bool):
                    db_io.set_param(PROFILE_EVAL, "eval", k, int(v), dtype='int')
                elif isinstance(v, int):
                    db_io.set_param(PROFILE_EVAL, "eval", k, v, dtype='int')
                elif isinstance(v, float):
                    db_io.set_param(PROFILE_EVAL, "eval", k, v, dtype='float')
                elif v is None:
                    db_io.set_param(PROFILE_EVAL, "eval", k, "None", dtype='str')
                else:
                    db_io.set_param(PROFILE_EVAL, "eval", k, str(v), dtype='str')
            
            st.success("✅ 参数已成功保存至 MySQL！")
            st.rerun()
        except Exception as e:
            st.error(f"❌ 保存失败：{e}")
