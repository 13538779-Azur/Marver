export const ROUNDS_CONFIG = {
  round1: [
    {
      title: "1 基本评估 (T01)",
      steps: [
        { id: "T01_01", label: "01 股本市值计算" },
        { id: "T01_02", label: "02 阶段低价提取" },
        { id: "T01_03", label: "03 流通市值计算" }
      ]
    },
    {
      title: "2 形态拆解 (T02)",
      steps: [
        { id: "S01_04", label: "04 S01 找 D0x 候选" },
        { id: "S01_05", label: "05 S01 初验唯一阻断" },
        { id: "S02_06", label: "06 S02 找 MA60 拐点 D1" },
        { id: "S02_07", label: "07 S02 计算下行天数与形态" },
        { id: "S03_08", label: "08 S03 n_back 分档计算" },
        { id: "S03_09", label: "09 S03 确定地量日 D2" },
        { id: "S03_10", label: "10 S03 区间长度与 Offset" },
        { id: "S04_11", label: "11 S04 双窗口特征 A/B 扫描" },
        { id: "S04_12", label: "12 S04 D3 确定与反例标记" },
        { id: "S05_13", label: "13 S05 D4 最佳买点标记" }
      ]
    },
    {
      title: "3 校验与输出",
      steps: [
        { id: "Verify_16", label: "14 16 精验防线与 L1/L2/L3" },
        { id: "Output", label: "15 全局输出管理" }
      ]
    }
  ],
  round2: [
    {
      title: "阶段聚合",
      steps: [
        { id: "R2_PD1", label: "01 PD1 区间统计" },
        { id: "R2_PD2", label: "02 PD2 区间统计" },
        { id: "R2_PD3", label: "03 PD3 区间统计" }
      ]
    }
  ],
  round3: [
    {
      title: "逐日校验链 (开发中)",
      steps: [{ id: "R3_Pending", label: "01 待开发..." }]
    }
  ]
};

export const PARAMS_CONFIG: Record<string, any> = {
  T01_01: { desc: "自动读取流通股本。", boundaryConfig: { label: "股本合理边界", minKey: "share_cap_min_H", maxKey: "share_cap_max_H" } },
  T01_02: { desc: "找区间最低价。", boundaryConfig: { label: "低价合理边界", minKey: "stage_low_min_H", maxKey: "stage_low_max_H" } },
  T01_03: { desc: "D0x收盘价 × 流通股本。", boundaryConfig: { label: "市值合理边界", minKey: "mkt_cap_min_H", maxKey: "mkt_cap_max_H" } },
  
  S01_04: { desc: "寻找当前窗口的最低点作为候选。" },
  S01_05: {
    isBlocker: true,
    sections: [{
      title: "初验唯一条件",
      fields: [{ key: "n_back_low_H", label: "跌破 N 天新低", type: "number" }]
    }]
  },
  
  S02_06: { desc: "向前寻找 MA60 由跌转平的拐点。" },
  S02_07: {
    desc: "计算下行天数。超短/超长形态将标记为对抗样本，不阻断流程。",
    boundaryConfig: { label: "形态天数边界", minKey: "regime_main_min_H", maxKey: "regime_main_max_H" }
  },

  S03_08: {
    sections: [{
      title: "A/B 规则段长步长",
      cols: [
        { title: "A规则", fields: [{ key: "d2_rule_A_seg_H", label: "段长" }, { key: "d2_rule_A_step_H", label: "步长" }] },
        { title: "B规则", fields: [{ key: "d2_rule_B_seg_H", label: "段长" }, { key: "d2_rule_B_step_H", label: "步长" }] }
      ]
    }]
  },
  S03_09: { desc: "按 A 规则 TA_n 算最低点，B 规则算 Offset。" },
  S03_10: { desc: "自动计算 pd2_length, pd3_length 及 offset。", boundaryConfig: { label: "Offset 偏移边界 (天)", minKey: "d2_offset_min_H", maxKey: "d2_offset_max_H" } },

  S04_11: {
    sections: [{
      title: "特征 A/B 触发边界",
      cols: [
        { title: "A类", fields: [{ key: "a_chg", label: "涨幅%" }, { key: "a_ratio_lo", label: "量比下限" }] },
        { title: "B类", fields: [{ key: "b_chg_3d", label: "3日涨幅%" }, { key: "b_ratio_lo", label: "量比下限" }] }
      ]
    }]
  },
  S04_12: { desc: "正向先到先得，反向扫描反例池。" },
  S05_13: { desc: "自动标记 T-1 及 D4 Offset。", boundaryConfig: { label: "买入偏移容忍度", minKey: "d4_offset_min_H", maxKey: "d4_offset_max_H" } },

  Verify_16: { desc: "统计假 D0x 破位天数及量价序列。" },
  Output: {
    sections: [{
      title: "Qlib 特征推送",
      fields: [{ key: "qlib_features_list", label: "特征列", type: "text" }]
    }],
    outputConfig: true
  }
};
