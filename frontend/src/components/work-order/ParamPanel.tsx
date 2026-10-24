import { CheckCircle2, ShieldAlert } from "lucide-react";
import { EvalAxis } from "../common/EvalAxis";
import { SaveButton } from "../common/SaveButton";
import React, { useState } from "react";

export function ParamPanel({ currentConfig, formData, handleChange, isDirty, saving, handleSave, parentNodeObj }: any) {
  const [isAxisEditing, setIsAxisEditing] = useState(false);
  // 用于控制 S04 的 A/B/U 特征 Tab 切换
  const [activeTab, setActiveTab] = useState(0);

  const renderField = (field: any) => {
    const step = field.type === "float" ? 0.1 : 1;
    const parser = field.type === "float" ? parseFloat : parseInt;
    return (
      <div key={field.key} className="flex items-center gap-4 mb-3">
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

  // 判断是否是 S04 这种多特征卡片的场景
  const isMultiSection = currentConfig?.sections && currentConfig.sections.length > 1;
  const currentSection = isMultiSection ? currentConfig.sections[activeTab] : null;

  return (
    <div className="flex-1 p-6 border-r border-border/50 overflow-y-auto flex flex-col">
      <div className="h-[44px] flex items-center justify-between mb-6 border-b border-border/50 shrink-0">
        <h2 className="text-[16px] font-bold flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-primary" /> 参数与边界配置
        </h2>
        <div className="scale-90 origin-right">
           <SaveButton isDirty={isDirty} saving={saving} onClick={handleSave} text="保存当前修改" />
        </div>
      </div>
      
      <div className="space-y-6 flex-1">
        {parentNodeObj ? (
          <div className="p-8 text-center text-muted-foreground bg-muted/10 rounded-lg border border-border/50 border-dashed">
            <p>当前选中为数据输出项，无参数配置。</p>
            <p className="text-xs mt-2 opacity-70">返回左侧点击上方父节点可配置算法与边界。</p>
          </div>
        ) : (
          <>
            {currentConfig?.isBlocker && (
              <div className="p-4 mb-2 border border-red-500/30 bg-red-500/10 rounded-lg flex items-center gap-3 text-red-500 shrink-0">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span className="text-sm font-bold">全局唯一阻断点：不满足此条件，流程将直接中断并标记为 to_be_research！</span>
              </div>
            )}

            {(currentConfig?.desc || currentConfig?.note) && (
              <div className="text-sm text-muted-foreground bg-muted/10 p-4 rounded-md border border-border/30 space-y-3 shrink-0">
                {currentConfig.desc && <p>{currentConfig.desc}</p>}
              </div>
            )}

            {/* 优先渲染全局对抗边界（例如 S04 的天数边界） */}
            {currentConfig?.boundaryConfig && (
              <div className="shrink-0 mb-6">
                <EvalAxis formData={formData} handleChange={handleChange} config={currentConfig.boundaryConfig} onEditingChange={setIsAxisEditing} onSave={handleSave} />
              </div>
            )}

            {/* S03 专属：自定义规则与预览表 */}
            {currentConfig?.customRule && (
              <div className="p-5 border border-border/50 rounded-lg bg-muted/5 mb-6 shrink-0">
                <h4 className="text-sm font-bold text-foreground mb-4">{currentConfig.customRule.title}</h4>
                <div className="font-mono text-xs text-muted-foreground bg-background border border-border/50 p-3 rounded-md">
                  {currentConfig.customRule.formula}
                </div>
                <div className="space-y-4 max-w-[360px]">
                  {currentConfig.customRule.rules.map((rule: any) => (
                    <div key={rule.name} className="p-3 border border-border/50 rounded-md bg-background/30">
                      <div className="text-[14px] font-bold text-muted-foreground mb-3">{rule.name}</div>
                      <div className="flex items-center gap-6">
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-muted-foreground">段长</label>
                          <input type="number" value={formData[rule.segKey] ?? ""} onChange={(e) => handleChange(rule.segKey, parseInt(e.target.value))} className="w-[80px] h-8 px-2 bg-background border border-input rounded-md text-sm" />
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs text-muted-foreground">步长</label>
                          <input type="number" value={formData[rule.stepKey] ?? ""} onChange={(e) => handleChange(rule.stepKey, parseInt(e.target.value))} className="w-[80px] h-8 px-2 bg-background border border-input rounded-md text-sm" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {currentConfig.customRule.previewTable && (
                  <div className="mt-6 border-t border-border/50 pt-4">
                    <h5 className="text-[14px] font-bold text-foreground mb-3">天数分段结果预览</h5>
                    <div className="grid grid-cols-4 gap-y-2 text-[12px] text-muted-foreground font-mono">
                      <div className="font-bold text-muted-foreground border-b border-border/30 pb-1">天数分段</div>
                      <div className="font-bold text-muted-foreground border-b border-border/30 pb-1">A 规则</div>
                      <div className="font-bold text-muted-foreground border-b border-border/30 pb-1">B 规则</div>
                      <div className="font-bold text-muted-foreground border-b border-border/30 pb-1">C 规则</div>
                      {(() => {
                        const segA = Number(formData.d2_rule_A_seg_H) || 60;
                        const stepA = Number(formData.d2_rule_A_step_H) || 5;
                        const segB = Number(formData.d2_rule_B_seg_H) || 30;
                        const stepB = Number(formData.d2_rule_B_step_H) || 5;
                        const segC = Number(formData.d2_rule_C_seg_H) || 15;
                        const stepC = Number(formData.d2_rule_C_step_H) || 3;
                        const nA_min = 15, nB_min = 10, nC_min = 9;
                        const getN = (days: number, seg: number, step: number, n_min: number) => {
                          if (seg <= 0) return n_min;
                          const blocks = Math.floor(days / seg);
                          return n_min + step * blocks;
                        };
                        const s02MinEdge = Number(formData.regime_main_min_edge_H) || 15;
                        const s02MaxEdge = Number(formData.regime_main_max_edge_H) || 150;
                        const ranges = [];
                        ranges.push({ label: `<${s02MinEdge}`, val: s02MinEdge - 1 });
                        let current = s02MinEdge + 15;
                        while (current <= s02MaxEdge) {
                          ranges.push({ label: `<${current}`, val: current - 1 });
                          current += 15;
                        }
                        if (current - 15 < s02MaxEdge) {
                          ranges.push({ label: `<${s02MaxEdge}`, val: s02MaxEdge - 1 });
                        }
                        ranges.push({ label: `>${s02MaxEdge}`, val: s02MaxEdge });
                        return ranges.map(r => (
                          <React.Fragment key={r.label}>
                            <div>{r.label}</div>
                            <div className="text-green-500">{getN(r.val, segA, stepA, nA_min)}</div>
                            <div className="text-primary">{getN(r.val, segB, stepB, nB_min)}</div>
                            <div className="text-blue-500">{getN(r.val, segC, stepC, nC_min)}</div>
                          </React.Fragment>
                        ));
                      })()}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* S04 专属：A/B/U 特征 Tab 切换 */}
            {isMultiSection ? (
              <div className="shrink-0">
                {/* Tab 头部 */}
                <div className="flex gap-2 border-b border-border/50 pb-2 mb-4">
                  {currentConfig.sections.map((sec: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setActiveTab(idx)}
                      className={`px-4 py-2 text-sm font-medium rounded-t-md transition-colors ${activeTab === idx ? "bg-primary/10 text-primary border-b-2 border-primary" : "text-muted-foreground hover:bg-muted"}`}
                    >
                      {sec.title}
                    </button>
                  ))}
                </div>
                
                {/* Tab 内容 */}
                <div className="p-5 border border-border/50 rounded-lg bg-muted/5">
                  {currentSection?.desc && (
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap mb-4 leading-relaxed bg-background/50 p-2 rounded border border-border/30">
                      {currentSection.desc}
                    </p>
                  )}
                  {currentSection?.fields && (
                    <div className="space-y-1">
                      {currentSection.fields.map(renderField)}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* 普通单 Section 渲染 (S01 等) */
              currentConfig?.sections?.map((section: any, idx: number) => (
                <div key={idx} className="p-5 border border-border/50 rounded-lg bg-muted/5 mb-6 shrink-0">
                  <h4 className="text-sm font-bold mb-3 text-primary">{section.title}</h4>
                  {section.desc && <p className="text-xs text-muted-foreground whitespace-pre-wrap mb-4 leading-relaxed bg-background/50 p-2 rounded border border-border/30">{section.desc}</p>}
                  {section.fields && <div className="space-y-1 mt-2">{section.fields.map(renderField)}</div>}
                </div>
              ))
            )}
          </>
        )}
      </div>
    </div>
  );
}
