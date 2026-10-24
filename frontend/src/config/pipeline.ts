export const ROUNDS_CONFIG = {
  round1: [
    {
      title: "基本评估 Basic_Evaluate",
      steps: [
        {
          id: "R1_Group1",
          label: "1 股本市值",
          children: [
            { id: "T01_01", label: "流通股本" },
            { id: "T01_02", label: "阶段低价" },
            { id: "T01_03", label: "流通市值" }
          ]
        },
        {
          id: "R1_Group2",
          label: "2 归属板块 (待开发)",
          children: []
        }
      ]
    }
  ],
  round2: [
    {
      title: "特征日与校验 Shape_Classify",
      steps: [
        { id: "S01", label: "Step01 地价日 D0x", children: [] },
        { 
          id: "S02", 
          label: "Step02 拐点日 D1", 
          children: [
            { id: "S02_sub1", label: "下行天数 drop_days" }
          ] 
        },
        { 
          id: "S03", 
          label: "Step03 地量日 D2", 
          children: [
            { id: "S03_sub1", label: "预留" },
            { id: "S03_sub2", label: "预留" },
            { id: "S03_sub3", label: "预留" }
          ] 
        },
        { 
          id: "S04", 
          label: "Step04 信号日 D3", 
          children: [
            { id: "S04_sub1", label: "预留" },
            { id: "S04_sub2", label: "预留" },
            { id: "S04_sub3", label: "预留" }
          ] 
        },
        { 
          id: "S05", 
          label: "Step05 买入日 D4", 
          children: [
            { id: "S05_sub1", label: "预留" },
            { id: "S05_sub2", label: "预留" },
            { id: "S05_sub3", label: "预留" }
          ] 
        },
        { 
          id: "S06", 
          label: "Step06 启动日 D5（待开发）", 
          children: [
            { id: "S06_sub1", label: "预留" },
            { id: "S06_sub2", label: "预留" },
            { id: "S06_sub3", label: "预留" }
          ] 
        },
        { 
          id: "S07", 
          label: "Step07 浪顶日 D6（待开发）", 
          children: [
            { id: "S07_sub1", label: "预留" },
            { id: "S07_sub2", label: "预留" },
            { id: "S07_sub3", label: "预留" }
          ] 
        },
        { id: "S08", label: "Step08 D7（待开发）", children: [] }
      ]
    }
  ],
  round3: [
    {
      title: "阶段统计 Stage_Stat",
      steps: [
        { id: "R3_PD1", label: "（01）PD1 阶段统计", children: [] },
        { id: "R3_PD2", label: "（02）PD2 阶段统计", children: [] },
        { id: "R3_PD3", label: "（03）PD3 阶段统计", children: [] }
      ]
    }
  ],
  round4: [
    {
      title: "升维计算 Dimension_Lift",
      steps: [
        { id: "Verify", label: "（01）精验防线与轨迹", children: [] },
        { id: "R4_Lift", label: "（02）滑动窗口升维", children: [] }
      ]
    }
  ],
  round5: [
    {
      title: "tick级分时 Tick_Execution",
      steps: [{ id: "R5_Pending", label: "（01）待开发...", children: [] }]
    }
  ]
};

export const PARAMS_CONFIG: Record<string, any> = {
  // R1 组节点提示
  R1_Group1: { desc: "本组包含流通股本、阶段低价、流通市值三个基础指标，点击左侧子项配置具体边界。" },
  R1_Group2: { desc: "归属板块数据待接入。" },
  
  // R1 具体节点
  T01_01: { 
    desc: "自动计算流通股本。", 
    boundaryConfig: { label: "股本合理边界", minEdgeKey: "share_cap_min_edge_H", minCoreKey: "share_cap_min_core_H", maxCoreKey: "share_cap_max_core_H", maxEdgeKey: "share_cap_max_edge_H" },
    outputs: [
      { key: "share_cap_zone_A", label: "股本边界 (判定)", type: "config" },
      { key: "share_cap_value", label: "流通股本 (主输出)", type: "main" },
      { key: "无", label: "本步无辅助输出", type: "aux" }
    ]
  },
  T01_02: { 
    desc: "找区间最低价。", 
    boundaryConfig: { label: "低价合理边界", minEdgeKey: "stage_low_min_edge_H", minCoreKey: "stage_low_min_core_H", maxCoreKey: "stage_low_max_core_H", maxEdgeKey: "stage_low_max_edge_H" },
    outputs: [
      { key: "stage_low_zone_A", label: "低价边界 (判定)", type: "config" },
      { key: "stage_low_value", label: "阶段低价 (主输出)", type: "main" },
      { key: "无", label: "本步无辅助输出", type: "aux" }
    ]
  },
  T01_03: { 
    desc: "D0x收盘价 × 流通股本。", 
    boundaryConfig: { label: "市值合理边界", minEdgeKey: "mkt_cap_min_edge_H", minCoreKey: "mkt_cap_min_core_H", maxCoreKey: "mkt_cap_max_core_H", maxEdgeKey: "mkt_cap_max_edge_H" },
    outputs: [
      { key: "mkt_cap_zone_A", label: "市值边界 (判定)", type: "config" },
      { key: "mkt_cap_value", label: "流通市值 (主输出)", type: "main" },
      { key: "无", label: "本步无辅助输出", type: "aux" }
    ]
  },

  // R2
  S01: {
    isBlocker: true,
    sections: [{ title: "初验唯一阻断（不满足直接中断）", fields: [{ key: "n_back_low_H", label: "N天新低 n_back=", type: "number" }] }],
    outputs: [{ key: "verify_d0x", label: "初验状态 (status_A)" }]
  },
  S02: {
    desc: "向前寻找 MA60 由跌转平的拐点 D1，并计算下行天数。",
    boundaryConfig: { label: "形态天数边界", minEdgeKey: "regime_main_min_edge_H", minCoreKey: "regime_main_min_core_H", maxCoreKey: "regime_main_max_core_H", maxEdgeKey: "regime_main_max_edge_H" },
    outputs: [{ key: "drop_days_A", label: "下行天数" }, { key: "regime_A", label: "形态区域" }]
  },
  S03: {
    desc: "根据下行天数动态计算观察周期 n_back，确定地量日。",
    note: "n_back = min(max(n_min + step × ⌊drop_days / seg⌋, n_min), n_max)",
    sections: [{ title: "A/B 规则参数", cols: [{ title: "A 规则", fields: [{ key: "d2_rule_A_seg_H", label: "段长 (天)" }] }, { title: "B 规则", fields: [{ key: "d2_rule_B_seg_H", label: "段长 (天)" }] }] }],
    boundaryConfig: { label: "Offset 偏移边界", minEdgeKey: "d2_offset_min_edge_H", minCoreKey: "d2_offset_min_core_H", maxCoreKey: "d2_offset_max_core_H", maxEdgeKey: "d2_offset_max_edge_H" },
    outputs: [{ key: "pd2_length", label: "地量长度" }, { key: "D2_offset", label: "D2偏移量" }]
  },
  S04: {
    desc: "涨幅是核心特征；量比划定合理区间。",
    sections: [{ title: "特征 A/B", cols: [{ title: "A 类", fields: [{ key: "a_chg", label: "涨幅 > (%)", type: "float" }], boundaryFields: [{ key: "a_ratio_lo", label: "量比下限" }, { key: "a_ratio_hi", label: "量比上限" }] }, { title: "B 类", fields: [{ key: "b_chg_3d", label: "3日涨幅 > (%)", type: "float" }], boundaryFields: [{ key: "b_ratio_lo", label: "量比下限" }, { key: "b_ratio_hi", label: "量比上限" }] }] }],
    outputs: [{ key: "has_d3", label: "是否找到D3" }, { key: "false_signals_json", label: "反例池" }]
  },
  Verify: {
    sections: [{ title: "防线观察", fields: [{ key: "defense_window_H", label: "防线观察窗口 (天)", type: "number" }] }],
    outputs: [{ key: "refine_features_json", label: "精验特征" }]
  },
  S05: { 
    desc: "研究视角标记最佳买入日。", 
    boundaryConfig: { label: "买入偏移边界", minEdgeKey: "d4_offset_min_edge_H", minCoreKey: "d4_offset_min_core_H", maxCoreKey: "d4_offset_max_core_H", maxEdgeKey: "d4_offset_max_edge_H" },
    outputs: [{ key: "D4_idx", label: "买入日" }, { key: "D4_offset", label: "买入偏移量" }]
  },
  R3_PD1: { desc: "计算 PD1 阶段统计特征（待开发）", outputs: [] },
  R3_PD2: { desc: "计算 PD2 阶段统计特征（待开发）", outputs: [] },
  R3_PD3: { desc: "计算 PD3 阶段统计特征（待开发）", outputs: [] },
  R4_Lift: { desc: "逐日滑动窗口特征（待开发）", outputs: [] }
};
