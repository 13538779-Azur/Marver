export const ROUNDS_CONFIG = {
  round1: [
    {
      title: "基本面评估 Basic_Evaluate",
      steps: [
        {
          id: "R1_Group1",
          label: "1 股本市值",
          children: [
            { id: "T01_01", label: "流通股本", mainOutput: { label: "流通股本", key: "share_cap_value" }, configOutputs: [{ label: "股本边界", key: "share_cap_zone_A" }] },
            { id: "T01_02", label: "阶段低价", mainOutput: { label: "阶段低价", key: "stage_low_value" }, configOutputs: [{ label: "低价边界", key: "stage_low_zone_A" }] },
            { id: "T01_03", label: "流通市值", mainOutput: { label: "流通市值", key: "mkt_cap_value" }, configOutputs: [{ label: "市值边界", key: "mkt_cap_zone_A" }] }
          ]
        },
        { id: "R1_Group2", label: "2 归属板块 (待开发)", children: [] }
      ]
    }
  ],
  round2: [
    {
      title: "特征日与校验 Shape_Classify",
      steps: [
        { 
          id: "S01", 
          label: "Step01 地价日 D0x", 
          configOutputs: [{ label: "判定: 初验状态", key: "verify_d0x" }],
          mainOutput: { label: "D0x 日期", key: "D0x_date_A" },
          children: [] 
        },
        { 
          id: "S02", 
          label: "Step02 拐点日 D1", 
          configOutputs: [{ label: "判定: 形态区域", key: "regime_A" }],
          mainOutput: { label: "MA60拐点日日期", key: "D1_date_A" },
          children: [
            { id: "S02_sub1", label: "下行天数", key: "drop_days_A", type: "aux" }
          ] 
        },
        { 
          id: "S03", 
          label: "Step03 地量日 D2", 
          configOutputs: [{ label: "判定: TAn，n的取值", key: "n_back_used_A" }],
          mainOutput: { label: "D2 日期", key: "D2_date_A" },
          children: [
            { id: "S03_sub1", label: "D2日期_B规则, offset", keys: ["D2_date_B", "D2_offset_B"], type: "aux" },
            { id: "S03_sub2", label: "D2日期_C规则, offset", keys: ["D2_date_C", "D2_offset_C"], type: "aux" }
          ] 
        },
        { 
          id: "S04", 
          label: "Step04 信号日 D3", 
          configOutputs: [{ label: "判定: D3 触发状态", key: "d3_trigger_type_A" }],
          mainOutput: { label: "D3 日期", key: "D3_date_A" },
          children: [
            { id: "S04_sub1", label: "触发时涨幅", key: "d3_chg_A", type: "aux" },
            { id: "S04_sub2", label: "触发时量比", key: "d3_ratio_A", type: "aux" }
          ] 
        },
        { 
          id: "S05", 
          label: "Step05 回溯校验", 
          configOutputs: [{ label: "判定: 防线状态", key: "d0x_defense_status" }],
          mainOutput: { label: "反例池数量", key: "false_signals_count" },
          children: [
            { id: "S05_sub1", label: "反例池明细", key: "false_signals_json", type: "aux" },
            { id: "S05_sub2", label: "精验特征数据", key: "refine_features_json", type: "aux" }
          ] 
        },
        { 
          id: "S06", 
          label: "Step06 买入日 D4", 
          configOutputs: [{ label: "判定: D4 偏移", key: "D4_offset_zone" }],
          mainOutput: { label: "D4 日期", key: "D4_date_A" },
          children: [
            { id: "S06_sub1", label: "买入偏移天数", key: "D4_offset", type: "aux" }
          ] 
        },
        { id: "S07", label: "Step07 启动日 D5（待开发）", children: [] },
        { id: "S08", label: "Step08 浪顶日 D6（待开发）", children: [] },
        { id: "S09", label: "Step09 D7（待开发）", children: [] }
      ]
    }
  ],
  round3: [],
  round4: [],
  round5: []
};

export const PARAMS_CONFIG: Record<string, any> = {
  T01_01: { boundaryConfig: { label: "股本合理边界", minEdgeKey: "share_cap_min_edge_H", minCoreKey: "share_cap_min_core_H", maxCoreKey: "share_cap_max_core_H", maxEdgeKey: "share_cap_max_edge_H" } },
  T01_02: { boundaryConfig: { label: "低价合理边界", minEdgeKey: "stage_low_min_edge_H", minCoreKey: "stage_low_min_core_H", maxCoreKey: "stage_low_max_core_H", maxEdgeKey: "stage_low_max_edge_H" } },
  T01_03: { boundaryConfig: { label: "市值合理边界", minEdgeKey: "mkt_cap_min_edge_H", minCoreKey: "mkt_cap_min_core_H", maxCoreKey: "mkt_cap_max_core_H", maxEdgeKey: "mkt_cap_max_edge_H" } },
  
  S01: {
    isBlocker: true,
    sections: [{ title: "初验唯一阻断（不满足直接中断）", fields: [{ key: "n_back_low_H", label: "N天新低 n_back=", type: "number" }] }]
  },
  S02: {
    desc: "n=D1-D0x+1",
    boundaryConfig: { label: "形态天数边界", minEdgeKey: "regime_main_min_edge_H", minCoreKey: "regime_main_min_core_H", maxCoreKey: "regime_main_max_core_H", maxEdgeKey: "regime_main_max_edge_H" }
  },
  S03: {
    desc: "根据下行天数动态计算观察周期 n_back，确定地量日。",
    boundaryConfig: { label: "D2 Offset 边界", minEdgeKey: "d2_offset_min_edge_H", minCoreKey: "d2_offset_min_core_H", maxCoreKey: "d2_offset_max_core_H", maxEdgeKey: "d2_offset_max_edge_H" },
    customRule: {
      title: "TAn，n的算法规则",
      formula: "n_back = n_min + step × ⌊drop_days / seg⌋",
      rules: [
        { name: "A 规则", segKey: "d2_rule_A_seg_H", stepKey: "d2_rule_A_step_H" },
        { name: "B 规则", segKey: "d2_rule_B_seg_H", stepKey: "d2_rule_B_step_H" },
        { name: "C 规则", segKey: "d2_rule_C_seg_H", stepKey: "d2_rule_C_step_H" }
      ],
      previewTable: true
    }
  },
    S04: {
    desc: "根据量价特征寻找信号日，并反向修正特征。",
    boundaryConfig: { label: "D3 距 D0x 天数边界", minEdgeKey: "d3_days_min_edge_H", minCoreKey: "d3_days_min_core_H", maxCoreKey: "d3_days_max_core_H", maxEdgeKey: "d3_days_max_edge_H" },
    sections: [
      {
        title: "特征 A 规则（单日异动）",
        fields: [
          { key: "a_chg", label: "涨幅 > (%)", type: "float" },
          { key: "a_ratio_lo", label: "量比下限", type: "float" },
          { key: "a_ratio_hi", label: "量比上限", type: "float" }
        ]
      },
      {
        title: "特征 B 规则（三日异动）",
        fields: [
          { key: "b_chg_3d", label: "3日涨幅 > (%)", type: "float" },
          { key: "b_ratio_lo", label: "量比下限", type: "float" },
          { key: "b_ratio_hi", label: "量比上限", type: "float" }
        ]
      },
      {
        title: "特征 U 规则（伪特征探针）",
        desc: "D4步回溯确认：在 [D0x, D4] 区间内，寻找最接近量价齐升的那天",
        fields: [
          { key: "u_ratio_min", label: "量比底线", type: "float" },
          { key: "u_chg_min", label: "实体涨幅底线 (%)", type: "float" },
          { key: "u_days_max", label: "窗口回溯天数上限", type: "number" }
        ]
      }
    ]
  },
  S05: {
    desc: "回溯 D3 信号前的防线是否破位，并扫描历史假突破形成反例池。",
    sections: [{ title: "防线观察参数", fields: [{ key: "defense_window_H", label: "D0x 防线观察窗口 (天)", type: "number" }] }]
  },
  S06: { 
    desc: "研究视角标记最佳买入日。", 
    boundaryConfig: { label: "买入偏移边界", minEdgeKey: "d4_offset_min_edge_H", minCoreKey: "d4_offset_min_core_H", maxCoreKey: "d4_offset_max_core_H", maxEdgeKey: "d4_offset_max_edge_H" } 
  }
};
