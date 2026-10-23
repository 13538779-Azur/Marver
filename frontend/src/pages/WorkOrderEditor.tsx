import { useState, useEffect } from "react";
import { ArrowLeft, Save, Settings, Layers, CheckCircle2 } from "lucide-react";

// ==========================================
// 1. 核心配置区
// ==========================================
const STAGES_CONFIG = [
  {
    title: "1 基本评估",
    steps: [{ id: "T01_fill", label: "01 基础指标与市值" }]
  },
  {
    title: "2 形态拆解",
    steps: [
      { id: "S01", label: "02 S01 寻底与初验 (D0x)" },
      { id: "S02", label: "03 S02 拐点与下行天数 (D1)" },
      { id: "S03", label: "04 S03 地量核心配置 (D2)" },
      { id: "S04", label: "05 S04 信号日与反例 (D3)" },
      { id: "S05", label: "06 S05 最佳买点标记 (D4)" }
    ]
  },
  {
    title: "3 校验与输出",
    steps: [
      { id: "verify", label: "07 16 精验防线" },
      { id: "output", label: "08 全局输出管理" }
    ]
  }
];

const PARAMS_CONFIG: Record<string, any> = {
  T01_fill: { desc: "依赖 S01 找到的 D0x 坐标，自动计算股本、市值等基础指标，并回填至 T01 区域。无需手动配置阈值。" },
  S01: {
    sections: [{
      title: "S01 初验配置",
      fields: [{ key: "n_back_low_H", label: "跌破 N 天新低 (天)", type: "number" }],
      strictKey: "strict_mode_S01_H"
    }]
  },
  S02: {
    sections: [{
      title: "S02 MA60拐点与形态划分",
      fields: [
        { key: "regime_main_min_H", label: "Main 形态下限 (天)", type: "number" },
        { key: "regime_main_max_H", label: "Main 形态上限 (天)", type: "number" }
      ],
      strictKey: "strict_mode_S02_H"
    }]
  },
  S03: {
    sections: [{
      title: "S03 找地量日 D2 配置",
      cols: [
        {
          title: "A 规则 (主锚点)",
          fields: [
            { key: "d2_rule_A_seg_H", label: "段长 (天)" },
            { key: "d2_rule_A_step_H", label: "步长 (+n)" },
            { key: "d2_rule_A_n_min_H", label: "下限 N" },
            { key: "d2_rule_A_n_max_H", label: "上限 N" }
          ]
        },
        {
          title: "B 规则 (对照)",
          fields: [
            { key: "d2_rule_B_seg_H", label: "段长 (天)" },
            { key: "d2_rule_B_step_H", label: "步长 (+n)" },
            { key: "d2_rule_B_n_min_H", label: "下限 N" },
            { key: "d2_rule_B_n_max_H", label: "上限 N" }
          ]
        }
      ],
      strictKey: "strict_mode_S03_H"
    }]
  },
  S04: {
    sections: [{
      title: "S04 找信号日 D3 配置",
      cols: [
        {
          title: "A 类单日异动",
          fields: [
            { key: "a_chg", label: "涨幅 (%)", type: "float" },
            { key: "a_ratio_lo", label: "量比下限", type: "float" },
            { key: "a_ratio_hi", label: "量比上限", type: "float" }
          ]
        },
        {
          title: "B 类三日异动",
          fields: [
            { key: "b_chg_3d", label: "3日涨幅 (%)", type: "float" },
            { key: "b_ratio_lo", label: "量比下限", type: "float" },
            { key: "b_ratio_hi", label: "量比上限", type: "float" }
          ]
        }
      ],
      extraFields: [{ key: "defense_window_H", label: "防线观察窗口 (天)", type: "number" }],
      strictKey: "strict_mode_S04_H"
    }]
  },
  S05: { desc: "基于研究视角的 T-1 自动标记最佳买入日，并计算与 D3 的偏移天数（D4_offset）。无需手动配置阈值。" },
  verify: { desc: "回扫历史反例与精验特征，防线观察窗口已在 S04 中配置。" },
  output: {
    sections: [{
      title: "传给 Qlib 的特征列",
      fields: [{ key: "qlib_features_list", label: "特征列表", type: "text" }]
    }]
  }
};

// ==========================================
// 2. 页面主组件
// ==========================================
export function WorkOrderEditor() {
  const [saving, setSaving] = useState(false);
  const [activeNode, setActiveNode] = useState("S01");
  const [activeRound, setActiveRound] = useState("round1");

  // 状态默认值
  const [formData, setFormData] = useState<any>({
    order_name: "单边下跌_新策略",
    description: "测试编排功能",
    n_back_low_H: 60, strict_mode_S01_H: false,
    regime_main_min_H: 30, regime_main_max_H: 150, strict_mode_S02_H: false,
    d2_rule_A_seg_H: 30, d2_rule_A_step_H: 5, d2_rule_A_n_min_H: 10, d2_rule_A_n_max_H: 30,
    d2_rule_B_seg_H: 15, d2_rule_B_step_H: 3, d2_rule_B_n_min_H: 9, d2_rule_B_n_max_H: 33,
    strict_mode_S03_H: false,
    a_chg: 4.5, a_ratio_lo: 0.8, a_ratio_hi: 2.0,
    b_chg_3d: 7.5, b_ratio_lo: 1.0, b_ratio_hi: 1.5,
    defense_window_H: 5, strict_mode_S04_H: false,
    qlib_features_list: "x_ratio,y_change"
  });

  const handleChange = (key: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!formData.order_name?.trim()) return alert("请填写工作单名称");
    setSaving(true);
    try {
      const res = await fetch("/api/work_orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (data.status === "error") throw new Error(data.msg || "保存失败");
      alert("✅ 工作单已保存！");
    } catch (err: any) {
      alert(err.message || "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: any) => {
    const step = field.type === "float" ? 0.1 : 1;
    const parser = field.type === "float" ? parseFloat : parseInt;
    return (
      <div key={field.key} className="flex items-center gap-3 mb-3">
        <label className="w-32 text-sm text-muted-foreground shrink-0">{field.label}</label>
        <input
          type={field.type === "text" ? "text" : "number"}
          step={field.type === "text" ? undefined : step}
          value={formData[field.key] ?? ""}
          onChange={(e) => handleChange(field.key, field.type === "text" ? e.target.value : parser(e.target.value))}
          className="w-[180px] h-9 px-3 bg-background border border-input rounded-md text-sm focus:ring-1 focus:ring-primary outline-none"
        />
      </div>
    );
  };

  const currentConfig = PARAMS_CONFIG[activeNode];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* 顶部信息栏 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/50 pb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => window.history.back()} className="p-2 hover:bg-muted rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6 text-primary" /> 策略工作单
            </h1>
            <p className="text-sm text-muted-foreground mt-1">编排业务顺序，配置核心算法参数。</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <input type="text" value={formData.order_name} onChange={(e) => handleChange("order_name", e.target.value)} className="h-10 px-3 font-semibold text-lg bg-muted/20 border-b border-border/50 focus:outline-none" />
          <button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-2 rounded-md font-medium shadow-sm transition-all flex items-center gap-2">
            <Save className="w-4 h-4" /> {saving ? "保存中..." : "保存工作单"}
          </button>
        </div>
      </div>

      {/* 顶部 Tabs (Round 切换) */}
      <div className="flex gap-2">
        {["round1", "round2", "round3"].map(r => (
          <button
            key={r}
            onClick={() => setActiveRound(r)}
            disabled={r !== "round1"}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${activeRound === r ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground disabled:opacity-50"}`}
          >
            {r.toUpperCase()}
          </button>
        ))}
      </div>

      {/* 主体布局 */}
      <div className="flex gap-8 border border-border/50 rounded-xl bg-card shadow-sm p-6 min-h-[600px]">
        {/* 左侧树状导航 */}
        <div className="w-[280px] shrink-0 border-r border-border/50 pr-6">
          <div className="space-y-6">
            {STAGES_CONFIG.map(stage => (
              <div key={stage.title}>
                <h3 className="flex items-center gap-2 text-sm font-bold mb-3 text-muted-foreground">
                  <Layers className="w-4 h-4" /> {stage.title}
                </h3>
                <div className="space-y-1">
                  {stage.steps.map(step => (
                    <button
                      key={step.id}
                      onClick={() => setActiveNode(step.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition-all ${activeNode === step.id ? "bg-primary/10 text-primary font-semibold border-l-2 border-primary" : "text-muted-foreground hover:bg-muted/50"}`}
                    >
                      {step.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧配置面板 */}
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-2">
            <CheckCircle2 className="w-5 h-5 text-primary" /> 步骤配置
          </h2>
          
          {currentConfig?.desc ? (
            <p className="text-sm text-muted-foreground bg-muted/10 p-4 rounded-md border border-border/30">{currentConfig.desc}</p>
          ) : (
            <div className="space-y-6">
              {currentConfig?.sections?.map((section: any, idx: number) => (
                <div key={idx} className="p-5 border border-border/50 rounded-lg bg-muted/5">
                  <h4 className="text-sm font-bold mb-4 text-primary">{section.title}</h4>
                  
                  {/* 普通字段 */}
                  {section.fields?.map(renderField)}
                  
                  {/* 左右双栏字段 */}
                  {section.cols && (
                    <div className="grid grid-cols-2 gap-8 border-b border-border/50 pb-4 mb-4">
                      {section.cols.map((col: any, cIdx: number) => (
                        <div key={cIdx}>
                          <h5 className="text-xs font-bold text-muted-foreground mb-3">{col.title}</h5>
                          {col.fields.map(renderField)}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 额外独占字段 */}
                  {section.extraFields?.map(renderField)}
                  
                  {/* 阻断控制 */}
                  {section.strictKey && (
                    <div className="mt-6 pt-4 border-t border-border/50">
                      <label className="w-40 text-sm text-muted-foreground shrink-0 block mb-3">超出上下限控制</label>
                      <div className="flex gap-6">
                        <label className="flex items-center gap-2 cursor-pointer text-sm">
                          <input type="radio" checked={!formData[section.strictKey]} onChange={() => handleChange(section.strictKey, false)} className="w-4 h-4 text-primary focus:ring-primary" />
                          继续下一步
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer text-sm">
                          <input type="radio" checked={!!formData[section.strictKey]} onChange={() => handleChange(section.strictKey, true)} className="w-4 h-4 text-primary focus:ring-primary" />
                          终止任务
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}