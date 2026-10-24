import { useState, useEffect } from "react";
import { ArrowLeft, Settings, Layers, CheckCircle2, ShieldAlert, ListFilter, Circle, Database } from "lucide-react";
import { ROUNDS_CONFIG, PARAMS_CONFIG } from "../config/pipeline";
import { SaveButton } from "../components/common/SaveButton";
import { SaveStatusToast } from "../components/common/SaveStatusToast";

function EvalAxisEditor({ formData, handleChange, config }: { formData: any, handleChange: any, config: any }) {
  const minEdge = Number(formData[config.minEdgeKey]) || 0;
  const minCore = Number(formData[config.minCoreKey]) || 0;
  const maxCore = Number(formData[config.maxCoreKey]) || 100;
  const maxEdge = Number(formData[config.maxEdgeKey]) || 100;

  const displayMin = Math.min(0, minEdge - (maxEdge - minEdge) * 0.1);
  const displayMax = maxEdge + (maxEdge - minEdge) * 0.1;
  const totalRange = displayMax - displayMin || 1;

  const getPct = (val: number) => Math.max(0, Math.min(100, ((val - displayMin) / totalRange) * 100));

  const minEdgePct = getPct(minEdge);
  const minCorePct = getPct(minCore);
  const maxCorePct = getPct(maxCore);
  const maxEdgePct = getPct(maxEdge);

  return (
    <div className="p-5 border border-orange-500/20 rounded-lg bg-orange-500/5 mb-6">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-sm font-bold text-orange-500 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4" /> 对抗样本边界控制: {config.label}
        </h4>
      </div>
      
      <div className="flex flex-col space-y-3 mb-6 max-w-[280px]">
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-20">Min Edge</label>
          <input type="number" value={formData[config.minEdgeKey] ?? ""} onChange={(e) => handleChange(config.minEdgeKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-20">Min Core</label>
          <input type="number" value={formData[config.minCoreKey] ?? ""} onChange={(e) => handleChange(config.minCoreKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-20">Max Core</label>
          <input type="number" value={formData[config.maxCoreKey] ?? ""} onChange={(e) => handleChange(config.maxCoreKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
        <div className="flex items-center justify-between gap-4">
          <label className="text-xs text-muted-foreground shrink-0 w-20">Max Edge</label>
          <input type="number" value={formData[config.maxEdgeKey] ?? ""} onChange={(e) => handleChange(config.maxEdgeKey, parseFloat(e.target.value))} className="w-full h-8 px-2 bg-background border border-input rounded-md text-sm" />
        </div>
      </div>

      <div className="relative mt-2">
        <div className="relative text-[10px] text-muted-foreground font-mono h-3 mb-1 w-full">
          <span className="absolute text-gray-500" style={{ left: `${minEdgePct}%`, transform: 'translateX(-50%)' }}>{minEdge}</span>
          <span className="absolute text-green-500/70" style={{ left: `${minCorePct}%`, transform: 'translateX(-50%)' }}>{minCore}</span>
          <span className="absolute text-green-500/70" style={{ left: `${maxCorePct}%`, transform: 'translateX(-50%)' }}>{maxCore}</span>
          <span className="absolute text-gray-500" style={{ left: `${maxEdgePct}%`, transform: 'translateX(-50%)' }}>{maxEdge}</span>
        </div>
        
        <div className="relative h-2 bg-muted/30 rounded-full w-full">
          <div className="absolute h-full bg-blue-500/50" style={{ left: `${minEdgePct}%`, width: `${maxEdgePct - minEdgePct}%` }} />
          <div className="absolute h-full bg-green-500" style={{ left: `${minCorePct}%`, width: `${maxCorePct - minCorePct}%` }} />
        </div>
      </div>
    </div>
  );
}

export function WorkOrderEditor() {
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [toastData, setToastData] = useState<any>(null);
  const [activeRound, setActiveRound] = useState<"round1"|"round2"|"round3"|"round4"|"round5">("round1");
  const [activeNode, setActiveNode] = useState("T01_01");

  const [formData, setFormData] = useState<any>({
    order_name: "v_reversal_base",
    description: "测试编排功能",
    share_cap_min_edge_H: 0.5, share_cap_min_core_H: 1.0, share_cap_max_core_H: 50.0, share_cap_max_edge_H: 60.0,
    stage_low_min_edge_H: 0.5, stage_low_min_core_H: 1.0, stage_low_max_core_H: 50.0, stage_low_max_edge_H: 60.0,
    mkt_cap_min_edge_H: 0.5, mkt_cap_min_core_H: 0.75, mkt_cap_max_core_H: 240.0, mkt_cap_max_edge_H: 300.0,
    n_back_low_H: 60, defense_window_H: 5,
    regime_main_min_edge_H: 20, regime_main_min_core_H: 30, regime_main_max_core_H: 150, regime_main_max_edge_H: 160,
    d2_rule_A_seg_H: 30, d2_rule_A_step_H: 5, d2_rule_B_seg_H: 15, d2_rule_B_step_H: 3,
    a_chg: 4.5, a_ratio_lo: 0.8, a_ratio_hi: 2.0, b_chg_3d: 7.5, b_ratio_lo: 1.0, b_ratio_hi: 1.5,
    d2_offset_min_edge_H: 0, d2_offset_min_core_H: 0, d2_offset_max_core_H: 10, d2_offset_max_edge_H: 15,
    d4_offset_min_edge_H: 0, d4_offset_min_core_H: 0, d4_offset_max_core_H: 3, d4_offset_max_edge_H: 5,
  });

  // 首次加载拉取参数
  useEffect(() => {
    fetch(`/api/work_orders/v_reversal_base`)
      .then(res => res.json())
      .then(data => {
        if (data.status === "success" && data.params) {
          setFormData((prev: any) => ({ ...prev, ...data.params }));
          setIsDirty(false);
        }
      })
      .catch(err => console.error("拉取工单参数失败", err));
  }, []);

  const handleChange = (key: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
    setIsDirty(true);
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
      
      const text = await res.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        throw new Error(`后端返回异常 (HTTP ${res.status}): ${text.substring(0, 50)}`);
      }
      
      if (data.status === "error") throw new Error(data.msg || "保存失败");
      
      setIsDirty(false);
      if (data.json_saved && data.db_saved) {
        setToastData({ success: true, msg: "双写成功 (JSON + DB)" });
      } else if (data.json_saved) {
        setToastData({ success: true, msg: "仅写 JSON (DB 未写入)" });
      }
      
    } catch (err: any) {
      setToastData({ success: false, msg: err.message });
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: any) => {
    const step = field.type === "float" ? 0.1 : 1;
    const parser = field.type === "float" ? parseFloat : parseInt;
    return (
      <div key={field.key} className="flex items-center gap-3 mb-3">
        <label className="w-40 text-sm text-muted-foreground shrink-0">{field.label}</label>
        <input
          type={field.type === "text" ? "text" : "number"}
          step={field.type === "text" ? undefined : step}
          value={formData[field.key] ?? ""}
          onChange={(e) => handleChange(field.key, field.type === "text" ? e.target.value : parser(e.target.value))}
          className="w-full max-w-[240px] flex-1 h-9 px-3 bg-background border border-input rounded-md text-sm focus:ring-1 focus:ring-primary outline-none min-w-0"
        />
      </div>
    );
  };

  const currentConfig = PARAMS_CONFIG[activeNode];
  const currentSteps = ROUNDS_CONFIG[activeRound] || [];

  return (
    <div className="p-6 max-w-[1400px] mx-auto space-y-6">
      {/* 顶部信息栏 */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border/50 pb-6">
        <div className="flex items-center gap-4">
          <button onClick={() => window.history.back()} className="p-2 hover:bg-muted rounded-full">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-[20px] font-bold flex items-center gap-2">
              <Settings className="w-6 h-6 text-primary" /> 工单配置
            </h1>
            <p className="text-sm text-muted-foreground mt-1">统一管理策略参数、边界控制与输出项</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex flex-col">
            <label className="text-[10px] text-muted-foreground ml-1">策略大类</label>
            <input type="text" value={formData.order_name} onChange={(e) => handleChange("order_name", e.target.value)} className="h-8 px-3 font-semibold bg-muted/20 border-b border-border/50 focus:outline-none" />
          </div>
          <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存工作单" />
        </div>
      </div>

      {/* 顶部 Tabs */}
      <div className="flex items-center justify-between border-b border-border/50 pb-2">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "round1", label: "R1 基本面" },
            { id: "round2", label: "R2 特征日与校验" },
            { id: "round3", label: "R3 阶段统计" },
            { id: "round4", label: "R4 升维计算" },
            { id: "round5", label: "R5 tick级分时" }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveRound(tab.id as any);
                const config = ROUNDS_CONFIG[tab.id as keyof typeof ROUNDS_CONFIG];
                if (config && config[0]?.steps[0]) {
                  const firstStep = config[0].steps[0];
                  if (firstStep.children && firstStep.children.length > 0) {
                     setActiveNode(firstStep.children[0].id);
                  } else {
                     setActiveNode(firstStep.id);
                  }
                }
              }}
              className={`px-4 py-2 text-[16px] font-medium rounded-t-md transition-colors ${activeRound === tab.id ? "bg-primary/10 text-primary border-b-2 border-primary" : "text-muted-foreground hover:bg-muted"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        
        <button className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-blue-500 bg-blue-500/10 hover:bg-blue-500/20 rounded-md transition-colors border border-blue-500/20 mb-1">
          <ListFilter className="w-3.5 h-3.5" /> 默认输出 12 列
        </button>
      </div>

      {/* 主体三栏布局 */}
      <div className="flex border border-border/50 rounded-xl bg-card shadow-sm min-h-[700px] overflow-hidden">
        {/* 左 1/4：树状导航 */}
        <div className="w-[280px] shrink-0 border-r border-border/50 p-6 bg-muted/5">
          <h2 className="text-[16px] font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-2">
            <Layers className="w-5 h-5 text-primary" /> 标准步骤
          </h2>
          <div className="space-y-6">
            {currentSteps.map((group: any) => (
              <div key={group.title} className="flex flex-col relative">
                <div className="flex items-center gap-2 mb-2">
                  <div className="w-4 flex justify-center shrink-0">
                    <Layers className="w-4 h-4 text-primary/70 shrink-0" />
                  </div>
                  <span className="text-sm font-bold text-muted-foreground truncate">{group.title}</span>
                </div>
                
                <div className="pl-4 ml-2 border-l border-border/30 space-y-1">
                  {group.steps.map((sub: any, idx: number) => (
                    <div key={idx} className="flex flex-col relative">
                      <div 
                        onClick={() => setActiveNode(sub.id)}
                        className={`flex items-center relative min-h-[40px] cursor-pointer group rounded-r-md transition-colors ${activeNode === sub.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                      >
                        <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                        <div className="flex items-center gap-2 pl-3 w-full overflow-hidden pr-2">
                          <Circle className={`w-2.5 h-2.5 shrink-0 ${activeNode === sub.id ? "text-primary fill-primary" : "text-muted-foreground/40"}`} />
                          <span className={`text-sm truncate ${activeNode === sub.id ? "text-primary font-semibold" : "text-foreground/80 group-hover:text-foreground"}`}>{sub.label}</span>
                        </div>
                      </div>

                      {sub.children && sub.children.length > 0 && (
                        <div className="pl-6 mt-1 mb-2 space-y-1 border-l border-border/30 ml-1">
                          {sub.children.map((child: any, cIdx: number) => (
                            <div 
                              key={cIdx} 
                              onClick={() => setActiveNode(child.id)}
                              className={`flex items-center gap-2 relative min-h-[28px] cursor-pointer group rounded-r-md transition-colors ${activeNode === child.id ? "bg-primary/10" : "hover:bg-muted/50"}`}
                            >
                              <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                              <div className={`w-1 h-1 rounded-full shrink-0 ${activeNode === child.id ? "bg-primary" : "bg-muted-foreground/20"}`}></div>
                              <span className={`text-[13px] ${activeNode === child.id ? "text-primary font-semibold" : "text-muted-foreground/80 group-hover:text-foreground"}`}>{child.label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 中 1/2：算法参数与边界 */}
        <div className="flex-1 p-6 border-r border-border/50 overflow-y-auto flex flex-col">
          <div className="flex items-center justify-between border-b border-border/50 pb-2 mb-6">
            <h2 className="text-[16px] font-bold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-primary" /> 参数与边界配置
            </h2>
            <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存当前修改" />
          </div>
          
          <div className="space-y-6 flex-1">
            {currentConfig?.isBlocker && (
              <div className="p-4 mb-2 border border-red-500/30 bg-red-500/10 rounded-lg flex items-center gap-3 text-red-500">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span className="text-sm font-bold">全局唯一阻断点：不满足此条件，流程将直接中断并标记为 to_be_research！</span>
              </div>
            )}

            {(currentConfig?.desc || currentConfig?.note) && (
              <div className="text-sm text-muted-foreground bg-muted/10 p-4 rounded-md border border-border/30 space-y-3">
                {currentConfig.desc && <p>{currentConfig.desc}</p>}
                {currentConfig.note && (
                  <div className="font-mono text-xs text-primary bg-primary/10 p-3 rounded-md border border-primary/20">
                    {currentConfig.note}
                  </div>
                )}
              </div>
            )}

            {currentConfig?.sections?.map((section: any, idx: number) => (
              <div key={idx} className="p-5 border border-border/50 rounded-lg bg-muted/5 mb-6">
                <h4 className="text-sm font-bold mb-4 text-primary">{section.title}</h4>
                {section.fields?.map(renderField)}
                {section.cols && (
                  <div className="space-y-4 pb-2">
                    {section.cols.map((col: any, cIdx: number) => (
                      <div key={cIdx} className="p-4 rounded-md border border-border/50 bg-background/50">
                        <h5 className="text-sm font-bold text-primary mb-3">{col.title}</h5>
                        {col.fields && <div className="flex flex-wrap gap-x-8 gap-y-2">{col.fields.map(renderField)}</div>}
                        {col.boundaryFields && (
                          <div className="mt-4 pt-3 border-t border-orange-500/20">
                            <h6 className="text-xs font-bold text-orange-500 mb-2 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" /> 量比合理区间
                            </h6>
                            <div className="flex flex-wrap gap-x-8 gap-y-2">{col.boundaryFields.map(renderField)}</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {currentConfig?.boundaryConfig && (
              <EvalAxisEditor formData={formData} handleChange={handleChange} config={currentConfig.boundaryConfig} />
            )}
          </div>
        </div>

        {/* 右 1/4：输出管理 */}
        <div className="w-[300px] shrink-0 bg-muted/5 p-6 flex flex-col">
          <h2 className="text-[16px] font-bold mb-6 flex items-center gap-2 border-b border-border/50 pb-2">
            <Database className="w-5 h-5 text-blue-500" /> 输出管理
          </h2>
          
          <div className="flex-1 space-y-6">
            <div className="p-4 rounded-lg border border-blue-500/30 bg-blue-500/5">
              <h4 className="text-sm font-bold text-blue-500 mb-4">1. 工单配置输出</h4>
              <ul className="text-sm text-muted-foreground space-y-3">
                {currentConfig?.outputs?.filter((o: any) => o.type === "config").map((out: any, idx: number) => (
                  <li key={idx} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0"></span>
                      <span>{out.label}</span>
                    </div>
                    <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary/80 w-max ml-3.5">{out.key}</code>
                  </li>
                ))}
                {(!currentConfig?.outputs || currentConfig.outputs.filter((o: any) => o.type === "config").length === 0) && (
                  <span className="text-sm text-muted-foreground italic">无</span>
                )}
              </ul>
            </div>

            <div className="p-4 rounded-lg border border-blue-500/30 bg-blue-500/5">
              <h4 className="text-sm font-bold text-blue-500 mb-4">2. Process 数据输出</h4>
              <ul className="text-sm text-muted-foreground space-y-4">
                {currentConfig?.outputs?.filter((o: any) => o.type === "main" || o.type === "aux").map((out: any, idx: number) => (
                  <li key={idx} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${out.type === 'main' ? 'bg-green-400' : 'bg-gray-400'} shrink-0`}></span>
                      <span className={out.type === 'main' ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                        {out.type === 'main' ? '主输出: ' : '辅助: '}
                        {out.label}
                      </span>
                    </div>
                    {out.key !== "无" && (
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary/80 w-max ml-3.5">{out.key}</code>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>

      <SaveStatusToast isOpen={!!toastData} onClose={() => setToastData(null)} data={toastData} />
    </div>
  );
}
