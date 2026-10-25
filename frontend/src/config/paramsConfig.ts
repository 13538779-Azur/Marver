export const PARAMS_CONFIG: Record<string, any> = {
  // === R1 参数与边界 ===
  T01_01: { boundaryConfig: { label: "股本合理边界", minEdgeKey: "share_cap_min_edge_H", minCoreKey: "share_cap_min_core_H", maxCoreKey: "share_cap_max_core_H", maxEdgeKey: "share_cap_max_edge_H" } },
  T01_02: { boundaryConfig: { label: "低价合理边界", minEdgeKey: "stage_low_min_edge_H", minCoreKey: "stage_low_min_core_H", maxCoreKey: "stage_low_max_core_H", maxEdgeKey: "stage_low_max_edge_H" } },
  T01_03: { boundaryConfig: { label: "市值合理边界", minEdgeKey: "mkt_cap_min_edge_H", minCoreKey: "mkt_cap_min_core_H", maxCoreKey: "mkt_cap_max_core_H", maxEdgeKey: "mkt_cap_max_edge_H" } },
  
  // === R2 参数与边界 ===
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
    desc: "D3 为 [D0x, T] 区间内的次高价日（DH1），属于客观极值。",
    boundaryConfig: { label: "D3 距 D0x 天数边界", minEdgeKey: "d3_days_min_edge_H", minCoreKey: "d3_days_min_core_H", maxCoreKey: "d3_days_max_core_H", maxEdgeKey: "d3_days_max_edge_H" },
    sections: []
  },
  S05: { 
    desc: "研究视角标记最佳买入日：D4 = T - 1。", 
    boundaryConfig: { label: "买入偏移边界", minEdgeKey: "d4_offset_min_edge_H", minCoreKey: "d4_offset_min_core_H", maxCoreKey: "d4_offset_max_core_H", maxEdgeKey: "d4_offset_max_edge_H" } 
  }
};
