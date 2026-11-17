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
          label: "Step04 次高价日 D3", 
          configOutputs: [{ label: "判定: 距底天数", key: "d3_days_from_d0x" }],
          children: [
            { id: "S04_sub1", label: "信号日日期, n_offset", keys: ["D3_date_A", "d3_days_from_d0x"], type: "aux" },
            { id: "S04_sub2", label: "TR/TA5, 涨幅, 累计涨幅(D0x起)", keys: ["d3_trigger_ratio", "d3_trigger_chg", "d3_cum_chg_from_d0x"], type: "aux" }
          ]
        },
        { 
          id: "S05", 
          label: "Step05 次低价日 D4", 
          configOutputs: [{ label: "判定: Dbest偏移", key: "D4_offset" }],
          children: [
            { id: "S05_sub1", label: "最佳买入日, n_offset", keys: ["D4_date_A", "D4_offset"], type: "aux" },
            { id: "S05_sub2", label: "TR/TA5, 涨幅, 累计涨幅(D3起)", keys: ["d4_trigger_ratio", "d4_trigger_chg", "d4_cum_chg_from_d3"], type: "aux" }
          ] 
        },
        { id: "S06", label: "Step06 启动日 D5（待开发）", children: [] },
        { id: "S07", label: "Step07 浪顶日 D6（待开发）", children: [] }
      ]
    }
  ],
  round3: [],
  round4: [],
  round5: []
};