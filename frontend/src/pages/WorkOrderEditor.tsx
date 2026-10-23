import { useState, useEffect } from "react";
import { ArrowLeft, Save, Settings, Layers, CheckCircle2, ShieldAlert, ListFilter } from "lucide-react";
import { ROUNDS_CONFIG, PARAMS_CONFIG } from "../config/pipeline";

export function WorkOrderEditor() {
  const [saving, setSaving] = useState(false);
  const [activeNode, setActiveNode] = useState("S01_05");
  const [activeRound, setActiveRound] = useState<"round1" | "round2" | "round3">("round1");

  const [formData, setFormData] = useState<any>({
    order_name: "单边下跌_新策略",
    description: "测试编排功能",
    // 全局默认值
    n_back_low_H: 60, defense_window_H: 5,
    regime_main_min_H: 30, regime_main_max_H: 150,
    d2_rule_A_seg_H: 30, d2_rule_A_step_H: 5,
    d2_rule_B_seg_H: 15, d2_rule_B_step_H: 3,
    a_chg: 4.5, a_ratio_lo: 0.8, b_chg_3d: 7.5, b_ratio_lo: 1.0,
    qlib_features_list: "x_ratio,y_change",
    // 输出控制配置
    show_in_list: "D0x,D3,D4,rally_A",
    show_in_detail: "D2_offset,false_signals_json,refine_features_json"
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
  const currentSteps = ROUNDS_CONFIG[activeRound];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* 顶部栏 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/50 pb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => window.history.back()} className="p-2 hover:bg-muted rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Settings className="w-6 h-6 text-primary" /> 策略工作单
            </h1>
            <p className="text-sm text-muted-foreground mt-1">按单行步骤配置参数，并设定对抗样本边界。</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <input type="text" value={formData.order_name} onChange={(e) => handleChange("order_name", e.target.value)} className="h-10 px-3 font-semibold text-lg bg-muted/20 border-b border-border/50 focus:outline-none" />
          <button onClick={handleSave} disabled={saving} className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-2 rounded-md font-medium shadow-sm transition-all flex items-center gap-2">
            <Save className="w-4 h-4" /> {saving ? "保存中..." : "保存工作单"}
          </button>
        </div>
      </div>

      {/* Round 切换标签 */}
      <div className="flex gap-2 border-b border-border/50 pb-2">
        {["round1", "round2", "round3"].map(r => (
          <button
            key={r}
            onClick={() => setActiveRound(r as any)}
            className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${activeRound === r ? "bg-primary/10 text-primary border-b-2 border-primary" : "text-muted-foreground hover:bg-muted"}`}
          >
            {r.toUpperCase()}
          </button>
        ))}
      </div>

      {/* 主体 */}
      <div className="flex gap-8 border border-border/50 rounded-xl bg-card shadow-sm p-6 min-h-[600px]">
        {/* 左侧菜单 */}
        <div className="w-[280px] shrink-0 border-r border-border/50 pr-6">
          <div className="space-y-6">
            {currentSteps.map((stage: any) => (
              <div key={stage.title}>
                <h3 className="flex items-center gap-2 text-sm font-bold mb-3 text-muted-foreground">
                  <Layers className="w-4 h-4" /> {stage.title}
                </h3>
                <div className="space-y-1">
                  {stage.steps.map((step: any) => (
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

        {/* 右侧配置区 */}
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-2">
            <CheckCircle2 className="w-5 h-5 text-primary" /> 步骤配置
          </h2>
          
          {currentConfig?.isBlocker && (
            <div className="p-4 mb-6 border border-red-500/30 bg-red-500/10 rounded-lg flex items-center gap-3 text-red-500">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="text-sm font-bold">全局唯一阻断点：不满足此条件，流程将直接中断并标记为 to_be_research！</span>
            </div>
          )}
          
          {currentConfig?.desc && (
            <p className="text-sm text-muted-foreground bg-muted/10 p-4 rounded-md border border-border/30 mb-6">
              {currentConfig.desc}
            </p>
          )}

          <div className="space-y-6">
            {/* 参数栏 */}
            {currentConfig?.sections?.map((section: any, idx: number) => (
              <div key={idx} className="p-5 border border-border/50 rounded-lg bg-muted/5">
                <h4 className="text-sm font-bold mb-4 text-primary">{section.title}</h4>
                
                {section.fields?.map(renderField)}
                
                {section.cols && (
                  <div className="grid grid-cols-2 gap-8 pb-2">
                    {section.cols.map((col: any, cIdx: number) => (
                      <div key={cIdx}>
                        <h5 className="text-xs font-bold text-muted-foreground mb-3">{col.title}</h5>
                        {col.fields.map(renderField)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {/* 边界配置 (对抗样本) */}
            {currentConfig?.boundaryConfig && (
              <div className="p-5 border border-orange-500/20 rounded-lg bg-orange-500/5">
                <h4 className="text-sm font-bold mb-4 text-orange-500 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4" /> 对抗样本边界控制
                </h4>
                <p className="text-xs text-muted-foreground mb-4">超出设定边界的数据将被单独标记为对抗样本，不进入主形态统计。</p>
                <div className="flex gap-6">
                  {currentConfig.boundaryConfig.minKey && (
                    <div className="flex items-center gap-3">
                      <label className="text-sm text-muted-foreground">{currentConfig.boundaryConfig.label} (Min)</label>
                      <input type="number" value={formData[currentConfig.boundaryConfig.minKey] ?? ""} onChange={(e) => handleChange(currentConfig.boundaryConfig.minKey, parseFloat(e.target.value))} className="w-[100px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                    </div>
                  )}
                  {currentConfig.boundaryConfig.maxKey && (
                    <div className="flex items-center gap-3">
                      <label className="text-sm text-muted-foreground">{currentConfig.boundaryConfig.label} (Max)</label>
                      <input type="number" value={formData[currentConfig.boundaryConfig.maxKey] ?? ""} onChange={(e) => handleChange(currentConfig.boundaryConfig.maxKey, parseFloat(e.target.value))} className="w-[100px] h-9 px-3 bg-background border border-input rounded-md text-sm" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 输出管理 */}
            {currentConfig?.outputConfig && (
              <div className="p-5 border border-blue-500/20 rounded-lg bg-blue-500/5">
                <h4 className="text-sm font-bold mb-4 text-blue-500 flex items-center gap-2">
                  <ListFilter className="w-4 h-4" /> 前端展示与输出管理
                </h4>
                <div className="space-y-4">
                  <div>
                    <label className="text-sm text-muted-foreground block mb-2">列表页必显字段 (逗号分隔)</label>
                    <input type="text" value={formData.show_in_list} onChange={(e) => handleChange("show_in_list", e.target.value)} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground block mb-2">详情页可展开查看 (逗号分隔)</label>
                    <input type="text" value={formData.show_in_detail} onChange={(e) => handleChange("show_in_detail", e.target.value)} className="w-full h-9 px-3 bg-background border border-input rounded-md text-sm" />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}