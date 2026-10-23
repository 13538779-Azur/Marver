export const ROUNDS_CONFIG = {
  round1: [
    {
      title: "基本面评估 Basic_Evaluate",
      steps: [
        { id: "T01_01", label: "（01）流通股本" },
        { id: "T01_02", label: "（02）阶段低价" },
        { id: "T01_03", label: "（03）流通市值" }
      ]
    }
  ],
  round2: [
    {
      title: "特征日与校验 Shape_Classify",
      steps: [
        { id: "S01", label: "（01）寻底 D0x 与初验", children: ["初验唯一阻断"] },
        { id: "S02", label: "（02）拐点 D1 与下行天数", children: ["drop_days"] },
        { id: "S03", label: "（03）地量 D2 与 Offset", children: ["pd2_length", "d2_offset"] },
        { id: "S04", label: "（04）异动 D3 与防线", children: ["特征A", "特征B", "反例池"] },
        { id: "S05", label: "（05）买点 D4 标记", children: ["D4_offset"] }
      ]
    }
  ],
  round3: [
    {
      title: "阶段统计 Stage_Stat",
      steps: [
        { id: "R3_PD1", label: "（01）PD1 阶段统计" },
        { id: "R3_PD2", label: "（02）PD2 阶段统计" },
        { id: "R3_PD3", label: "（03）PD3 阶段统计" }
      ]
    }
  ],
  round4: [
    {
      title: "升维计算 Dimension_Lift",
      steps: [
        { id: "Verify", label: "（01）精验防线与轨迹" },
        { id: "R4_Lift", label: "（02）滑动窗口升维" }
      ]
    }
  ],
  round5: [
    {
      title: "tick级分时 Tick_Execution",
      steps: [{ id: "R5_Pending", label: "（01）待开发..." }]
    }
  ]
};

// 全局特征字典 (后期可以做成从后端读取)
export const FEATURE_DICTIONARY = [
  { group: "L1 基础基座", key: "close", desc: "收盘价", anchors: "D1/D2/D0x/D3/D4", sendQlib: true, showList: false, showDetail: true },
  { group: "L1 基础基座", key: "turnover", desc: "换手率", anchors: "D1/D2/D0x/D3/D4", sendQlib: true, showList: false, showDetail: true },
  { group: "L1 基础基座", key: "ma20_dist", desc: "相对MA20偏离", anchors: "D1/D2/D0x/D3/D4", sendQlib: true, showList: false, showDetail: true },
  { group: "L1 基础基座", key: "ma60_dist", desc: "相对MA60偏离", anchors: "D1/D2/D0x/D3/D4", sendQlib: true, showList: false, showDetail: true },
  { group: "L1 基础基座", key: "cum_ret_d0x", desc: "相对D0x累积涨幅", anchors: "D1/D2/D3/D4", sendQlib: true, showList: false, showDetail: true },
  { group: "区间聚合 (R2)", key: "pd1_mean_tr", desc: "PD1区间平均换手", anchors: "PD1", sendQlib: true, showList: true, showDetail: true },
  { group: "区间聚合 (R2)", key: "pd2_mean_tr", desc: "PD2区间平均换手", anchors: "PD2", sendQlib: true, showList: true, showDetail: true },
  { group: "特有产出", key: "d2_offset", desc: "D2 的 A/B 规则偏移量", anchors: "D2", sendQlib: true, showList: true, showDetail: true },
  { group: "特有产出", key: "false_signals_cnt", desc: "反例池数量", anchors: "D1~D0x", sendQlib: true, showList: false, showDetail: true },
  { group: "特有产出", key: "D4_offset", desc: "买入日相对 D3 偏移", anchors: "D4", sendQlib: true, showList: true, showDetail: true }
];

export const PARAMS_CONFIG: Record<string, any> = {
  T01_01: { desc: "自动计算流通股本。", boundaryConfig: { label: "股本合理边界", minKey: "share_cap_min_H", maxKey: "share_cap_max_H" } },
  T01_02: { desc: "找区间最低价。", boundaryConfig: { label: "低价合理边界", minKey: "stage_low_min_H", maxKey: "stage_low_max_H" } },
  T01_03: { desc: "D0x收盘价 × 流通股本。", boundaryConfig: { label: "市值合理边界", minKey: "mkt_cap_min_H", maxKey: "mkt_cap_max_H" } },
  S01: {
    isBlocker: true,
    sections: [{
      title: "初验唯一阻断（不满足直接中断）",
      fields: [{ key: "n_back_low_H", label: "跌破 N 天新低", type: "number" }]
    }]
  },
  S02: {
    desc: "向前寻找 MA60 由跌转平的拐点 D1，并计算下行天数。",
    boundaryConfig: { label: "形态天数边界", minKey: "regime_main_min_H", maxKey: "regime_main_max_H" }
  },
  S03: {
    desc: "根据下行天数动态计算观察周期 n_back，确定地量日。",
    note: "n_back = min(max(n_min + step × ⌊drop_days / seg⌋, n_min), n_max)",
    sections: [{
      title: "A/B 规则参数",
      cols: [
        { title: "A 规则 (主锚点)", fields: [{ key: "d2_rule_A_seg_H", label: "段长 (天)" }, { key: "d2_rule_A_step_H", label: "步长 (+n)" }] },
        { title: "B 规则 (对照)", fields: [{ key: "d2_rule_B_seg_H", label: "段长 (天)" }, { key: "d2_rule_B_step_H", label: "步长 (+n)" }] }
      ]
    }],
    boundaryConfig: { label: "Offset 偏移边界 (天)", minKey: "d2_offset_min_H", maxKey: "d2_offset_max_H" }
  },
  S04: {
    desc: "涨幅是触发 D3 信号的核心特征；量比用于划定合理区间，超出区间视为异常。",
    sections: [
      {
        title: "特征 A/B 触发条件",
        cols: [
          { title: "A 类单日异动", fields: [{ key: "a_chg", label: "核心特征：涨幅 > (%)", type: "float" }], boundaryFields: [{ key: "a_ratio_lo", label: "量比下限" }, { key: "a_ratio_hi", label: "量比上限" }] },
          { title: "B 类三日异动", fields: [{ key: "b_chg_3d", label: "核心特征：3日涨幅 > (%)", type: "float" }], boundaryFields: [{ key: "b_ratio_lo", label: "量比下限" }, { key: "b_ratio_hi", label: "量比上限" }] }
        ]
      }
    ]
  },
  Verify: {
    desc: "回扫历史反例与精验特征，防线观察窗口在此配置。",
    sections: [{
      title: "防线观察",
      fields: [{ key: "defense_window_H", label: "防线观察窗口 (天)", type: "number" }]
    }]
  },
  S05: { 
    desc: "基于研究视角的 T-1 自动标记最佳买入日，计算 D4 Offset。", 
    boundaryConfig: { label: "买入偏移容忍度 (天)", minKey: "d4_offset_min_H", maxKey: "d4_offset_max_H" } 
  },
  R3_PD1: { desc: "计算 PD1 阶段统计特征（待开发）" },
  R3_PD2: { desc: "计算 PD2 阶段统计特征（待开发）" },
  R3_PD3: { desc: "计算 PD3 阶段统计特征（待开发）" },
  R4_Lift: { desc: "逐日滑动窗口特征（待开发）" }
};
