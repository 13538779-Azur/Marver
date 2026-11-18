import { PageHeader } from "../../containers/PageHeader";
import { PageTitle } from "../../../main/typography";
import { Button, Dropdown, TextInput, Textarea, StatusBadge, DisplayValue } from "@/widgets";
import { CheckCircle2, Database, Layers, X } from "lucide-react";
import EvalAxis from "@/components/EvalAxisDisplay";
import { ROUNDS_CONFIG } from "./pipeline";
import { useSampleTask } from "@/hooks/useSampleTask";
import { useState } from "react";
import { SaveButton } from "@/widgets";

export function SampleProcess() {
  // 核心业务逻辑全部通过 Hook 引入
  const { taskStatus, resultData, showQlib, setShowQlib } = useSampleTask();

  // ---- stock_input 股票池输入 ----
  const [inputMode, setInputMode] = useState<"single" | "group" | "full_market">("single");
  const [codesText, setCodesText] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");

  const handleSaveStockList = async () => {
    setSaving(true);
    setSaveMsg("");
    try {
      const codes = codesText.split("\n").map(c => c.trim()).filter(Boolean);
      const res = await fetch("/api/test/stock_list", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: inputMode, codes }),
      });
      const data = await res.json();
      if (data.status === "success") {
        setSaved(true);
        setSaveMsg(`已写入 ${data.count} 个 code`);
      } else {
        setSaveMsg(`❌ ${data.msg || "保存失败"}`);
      }
    } catch (e: any) {
      setSaveMsg(`❌ ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      
      {/* 页面标题 */}
      <div>
        <PageTitle><svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
            <path d="M1 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-3zm5-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7zm5-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V2z"/>
          </svg>
          前测研究 Sample Process</PageTitle>
        <p className="text-xs text-[#94a3b8]">对单支股做基本分类，交由Qlib进行特征提取与聚类。</p>
      </div>

      {/* 输入表单：股票池 stock_input */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="text-xs text-[#94a3b8] mb-1">股票池模式</div>
            <Dropdown
              value={inputMode}
              onChange={(v) => { setInputMode(v); setSaved(false); setSaveMsg(""); }}
              options={[
                { value: "single", label: "单票 single" },
                { value: "group", label: "股票池 group" },
                { value: "full_market", label: "全市场 full_market" },
              ]}
              className="h-7"
            />
          </div>
          <div>
            <div className="text-xs text-[#94a3b8] mb-1">保存状态</div>
            <div className="text-xs font-semibold text-white h-7 flex items-center border-b border-border/50">
              {saved ? "已写入 data/test/stock_list.txt" : "未保存"}
            </div>
          </div>
        </div>

        {inputMode === "single" && (
          <div>
            <div className="text-xs text-[#94a3b8] mb-1">code（单个）</div>
            <TextInput
              value={codesText}
              onChange={(v: string) => { setCodesText(v); setSaved(false); }}
              placeholder="如 605179"
              className="h-7 border-b border-t-0 border-l-0 border-r-0 rounded-none px-0 focus:ring-0 focus:border-[#255485] text-xs font-mono"
            />
          </div>
        )}

        {inputMode === "group" && (
          <div>
            <div className="text-xs text-[#94a3b8] mb-1">codes（每行一个）</div>
            <Textarea
              value={codesText}
              onChange={(v: string) => { setCodesText(v); setSaved(false); }}
              placeholder={"605179\n600519"}
              className="min-h-[120px] text-xs font-mono"
            />
          </div>
        )}

        {inputMode === "full_market" && (
          <div className="text-xs text-[#94a3b8]">
            全市场模式不写本地文件，测试时直接读数据库。
          </div>
        )}

        {inputMode !== "full_market" && (
          <div className="flex justify-end items-center gap-3">
            {saveMsg && <span className="text-xs text-[#94a3b8]">{saveMsg}</span>}
            <SaveButton
              isDirty={!saved}
              saving={saving}
              onClick={handleSaveStockList}
              text="保存股票池"
            />
          </div>
        )}
      </div>

      {/* 结果展示区 */}
      {taskStatus === "success" && resultData && resultData.pipeline && (
        <div className="space-y-6 pt-6 border-t border-border/50">
          <div className="flex justify-between items-center">
            <h2 className="text-[18px] font-semibold flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
                <path fillRule="evenodd" d="M0 0h1v15h15v1H0zm10 3.5a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0V4.9l-3.613 4.417a.5.5 0 0 1-.74.037L7.06 6.767l-3.656 5.027a.5.5 0 0 1-.808-.588l4-5.5a.5.5 0 0 1 .758-.06l2.609 2.61L13.445 4H10.5a.5.5 0 0 1-.5-.5"/>
              </svg>
              步骤与关键指标
            </h2>
            <Button variant="secondary" onClick={() => setShowQlib(true)}>
              查看 Qlib 结论
            </Button>
          </div>

          <div className="p-6 rounded-lg border border-border bg-card">
            <div className="flex flex-col md:flex-row items-stretch relative">
              
              {/* 第一列：树 + 数值轴 */}
              <div className="flex-1 w-full relative pl-4 pr-4">
                <div className="absolute top-0 bottom-0 w-px bg-border/30 z-0" style={{ left: '260px' }}></div>

                {(() => {
                  const round1Steps = ROUNDS_CONFIG.round1[0]?.steps.flatMap((s: any) => s.children || []) || [];
                  const round2Steps = ROUNDS_CONFIG.round2[0]?.steps || [];
                  
                  const displayGroups = [
                    { title: "1 基本面评估 Basic_Evaluate", steps: round1Steps },
                    { title: "2 特征日与校验 Shape_Classify", steps: round2Steps }
                  ];

                  return displayGroups.map((group) => (
                    <div key={group.title} className="flex flex-col relative z-10 mb-6">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-4 flex justify-center shrink-0">
                          <Layers className="w-4 h-4 text-primary/70 shrink-0" />
                        </div>
                        <span className="text-xs font-bold text-[#94a3b8] truncate">{group.title}</span>
                      </div>
                      
                      <div className="pl-4 ml-2 border-l border-border/30 space-y-1">
                        {group.steps.map((sub: any, idx: number) => {
                          const mainVal = sub.mainOutput ? resultData.features?.[sub.mainOutput.key] : null;

                          return (
                            <div key={idx} className="flex flex-col relative">
                              <div className="flex items-center relative min-h-[36px]">
                                <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                                <div className="flex items-center gap-2 w-[220px] shrink-0 overflow-hidden pr-2">
                                  <div className="w-2.5 h-2.5 rounded-full bg-muted-foreground/40 shrink-0" />
                                  <span className="text-xs text-white/80 truncate">{sub.label}</span>
                                </div>
                                <div className="flex-1 flex items-center pl-4">
                                  <DisplayValue value={mainVal} className="text-xs font-medium text-primary" />
                                </div>
                              </div>

                              {sub.children && sub.children.length > 0 && (
                                <div className="pl-6 mt-1 mb-2 space-y-1 border-l border-border/30 ml-1">
                                  {sub.children.map((child: any, cIdx: number) => {
                                    const childVal = resultData.features?.[child.key];
                                    return (
                                      <div key={cIdx} className="flex flex-col relative">
                                        <div className="flex items-center gap-2 relative min-h-[28px]">
                                          <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                                          <div className="w-1 h-1 rounded-full bg-muted-foreground/20 shrink-0"></div>
                                          <span className="text-xs text-[#94a3b8] w-[180px] shrink-0">{child.label}</span>
                                          
                                          <div className="flex-1 pl-2">
                                            {child.evalKey ? (
                                              <EvalAxis data={resultData.features?.[child.evalKey]} evalKey={child.evalKey} params={resultData.params || {}} />
                                            ) : (
                                              <DisplayValue value={childVal} className="text-xs text-white/80" />
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              <div className="hidden md:block w-px bg-border/30 self-stretch my-2 mx-6"></div>

              {/* 第三列：防伪校验 */}
              <div className="w-[280px] shrink-0">
                <h3 className="text-xs font-semibold h-8 mb-2 text-[#94a3b8] flex items-center gap-2 mt-1">
                  <CheckCircle2 className="w-4 h-4" /> 防伪校验
                </h3>
                <div className="space-y-4 mt-2">
                  {Object.entries(resultData.pipeline)
                    .filter(([key]) => key.includes("Verify"))
                    .map(([key, val]: any) => (
                      <div key={key} className="flex flex-col gap-1 border-b border-border/50 pb-3 last:border-0">
                        <div className="flex items-center justify-between w-full">
                           <span className="text-xs font-medium truncate">{key}</span>
                        </div>
                        <div className="pl-6">
                           <StatusBadge status={val.status} reason={val.reason} />
                        </div>
                      </div>
                    ))}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Qlib 弹窗 */}
      {showQlib && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-lg shadow-2xl w-full max-w-4xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-border">
              <h3 className="text-[18px] font-semibold flex items-center gap-2">
                <Database className="w-5 h-5 text-primary" /> Qlib 特征回写与决策规则
              </h3>
              <Button variant="ghost" onClick={() => setShowQlib(false)} icon={<X className="w-5 h-5" />} className="px-2" />
            </div>
            <div className="p-6 overflow-y-auto bg-background">
              <pre className="text-xs font-mono text-[#94a3b8] whitespace-pre-wrap">
                {resultData?.rules || "暂无规则返回"}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}