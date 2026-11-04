import { Loader2, Play, CheckCircle2, Circle, AlertCircle, Database, Layers, Star } from "lucide-react";
import { DateGridPicker } from "../components/kit";
import { MetricsGrid } from "../components/MetricsGrid";
import EvalAxis from "../components/EvalAxisDisplay";
import { ROUNDS_CONFIG } from "../config/pipeline";
import { useSampleTask } from "../hooks/useSampleTask";

export function SampleProcess() {
  // 核心业务逻辑全部通过 Hook 引入
  const {
    stockCode, setStockCode, stockName,
    startDate, setStartDate, endDate, setEndDate,
    strategyId, setStrategyId, workOrderList,
    taskStatus, resultData, isCollected,
    showQlib, setShowQlib,
    handleSaveCase, handleSubmit
  } = useSampleTask();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      
      {/* 页面标题 */}
      <div>
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2 text-foreground">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
            <path d="M1 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-3zm5-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7zm5-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V2z"/>
          </svg>
          前测研究 Sample Process
        </h1>
        <p className="text-sm text-muted-foreground">对单支股做基本分类，交由Qlib进行特征提取与聚类。</p>
      </div>

      {/* 输入表单 */}
      <div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="text-sm text-muted-foreground mb-1">code</div>
              <input 
                type="text" 
                value={stockCode} 
                onChange={(e) => setStockCode(e.target.value)} 
                disabled={taskStatus === "polling" || taskStatus === "submitting"} 
                className="text-[16px] font-mono text-foreground bg-transparent w-full focus:outline-none border-b border-border/50 h-7" 
              />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">name</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center border-b border-border/50">{stockName}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">选择工作单 (Strategy)</div>
              <select 
                value={strategyId} 
                onChange={(e) => setStrategyId(e.target.value)}
                className="text-[14px] font-semibold text-primary bg-transparent border-b border-border/50 focus:outline-none h-7 w-full"
              >
                {workOrderList.map(order => (
                  <option key={order.name} value={order.name}>{order.name}</option>
                ))}
              </select>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">子形态</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center border-b border-border/50">(qlib回写)</div>
            </div>
          </div>

          <MetricsGrid taskStatus={taskStatus} resultData={resultData} />

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
            <div>
              <div className="text-sm text-muted-foreground mb-2">窗口期 from</div>
              <DateGridPicker value={startDate} onChange={setStartDate} disabled={taskStatus === "polling" || taskStatus === "submitting"} />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-2">窗口期 until</div>
              <DateGridPicker value={endDate} onChange={setEndDate} disabled={taskStatus === "polling" || taskStatus === "submitting"} />
            </div>
            <div></div>
            <div className="flex justify-end gap-3">
              <button 
                type="button" 
                onClick={handleSaveCase} 
                className={`h-[42px] px-4 font-semibold rounded-md border transition-colors flex items-center gap-2 whitespace-nowrap ${
                  isCollected 
                    ? "border-transparent bg-muted/30 text-muted-foreground/50" 
                    : "border-border text-muted-foreground hover:bg-muted"
                }`}
              >
                <Star className={`w-4 h-4 ${isCollected ? "fill-amber-500 text-amber-500" : ""}`} /> 
                {isCollected ? "已收藏" : "收藏案例"}
              </button>
              <button type="submit" disabled={taskStatus === "submitting" || taskStatus === "polling"} className={`w-full h-[42px] px-8 font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${taskStatus === "success" ? "bg-muted border border-border text-muted-foreground hover:bg-muted/80 cursor-pointer" : "bg-primary text-primary-foreground hover:bg-primary/90"}`}>
                {taskStatus === "submitting" || taskStatus === "polling" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                {taskStatus === "submitting" ? "提交中..." : taskStatus === "polling" ? "计算中..." : "Generator"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 结果展示区 */}
      {taskStatus === "success" && resultData && resultData.pipeline && (
        <div className="space-y-6 pt-6 border-t border-border/50">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
                <path fillRule="evenodd" d="M0 0h1v15h15v1H0zm10 3.5a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0V4.9l-3.613 4.417a.5.5 0 0 1-.74.037L7.06 6.767l-3.656 5.027a.5.5 0 0 1-.808-.588l4-5.5a.5.5 0 0 1 .758-.06l2.609 2.61L13.445 4H10.5a.5.5 0 0 1-.5-.5"/>
              </svg>
              步骤与关键指标
            </h2>
            <button onClick={() => setShowQlib(true)} className="px-4 py-2 bg-secondary text-secondary-foreground text-sm font-medium rounded-md hover:bg-secondary/80 transition-colors">
              查看 Qlib 结论
            </button>
          </div>

          <div className="p-6 rounded-lg border border-border bg-card">
            <div className="flex flex-col md:flex-row items-stretch relative">
              
              {/* 第一列：树 + 数值轴 */}
              <div className="flex-1 w-full relative pl-4 pr-4">
                <div className="absolute top-0 bottom-0 w-px bg-border/30 z-0" style={{ left: '260px' }}></div>

                {(() => {
                  const round1Steps = ROUNDS_CONFIG.round1[0]?.steps.flatMap(s => s.children || []) || [];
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
                        <span className="text-sm font-bold text-muted-foreground truncate">{group.title}</span>
                      </div>
                      
                      <div className="pl-4 ml-2 border-l border-border/30 space-y-1">
                        {group.steps.map((sub: any, idx: number) => {
                          const mainVal = sub.mainOutput ? resultData.features?.[sub.mainOutput.key] : null;
                          const displayMainVal = typeof mainVal === 'string' && mainVal.includes('2026') 
                                                  ? mainVal.substring(0, 10) 
                                                  : (mainVal !== undefined && mainVal !== null ? mainVal : "-");

                          return (
                            <div key={idx} className="flex flex-col relative">
                              <div className="flex items-center relative min-h-[36px]">
                                <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                                <div className="flex items-center gap-2 w-[220px] shrink-0 overflow-hidden pr-2">
                                  <Circle className="w-2.5 h-2.5 text-muted-foreground/40 shrink-0" />
                                  <span className="text-sm text-foreground/80 truncate">{sub.label}</span>
                                </div>
                                <div className="flex-1 flex items-center pl-4">
                                  <span className="text-sm font-medium text-primary">{displayMainVal}</span>
                                </div>
                              </div>

                              {sub.children && sub.children.length > 0 && (
                                <div className="pl-6 mt-1 mb-2 space-y-1 border-l border-border/30 ml-1">
                                  {sub.children.map((child: any, cIdx: number) => {
                                    let childVal = resultData.features?.[child.key];
                                    if (child.label === "预留" || childVal === undefined) childVal = "-";

                                    return (
                                      <div key={cIdx} className="flex flex-col relative">
                                        <div className="flex items-center gap-2 relative min-h-[28px]">
                                          <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                                          <div className="w-1 h-1 rounded-full bg-muted-foreground/20 shrink-0"></div>
                                          <span className="text-xs text-muted-foreground/60 w-[180px] shrink-0">{child.label}</span>
                                          
                                          <div className="flex-1 pl-2">
                                            {child.evalKey ? (
                                              <EvalAxis data={resultData.features?.[child.evalKey]} evalKey={child.evalKey} params={resultData.params || {}} />
                                            ) : (
                                              <span className="text-xs text-foreground/80">{String(childVal)}</span>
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
                <h3 className="text-sm font-semibold h-8 mb-2 text-muted-foreground flex items-center gap-2 mt-1">
                  <CheckCircle2 className="w-4 h-4" /> 防伪校验
                </h3>
                <div className="space-y-4 mt-2">
                  {Object.entries(resultData.pipeline)
                    .filter(([key]) => key.includes("Verify"))
                    .map(([key, val]: any) => {
                    let Icon = Circle;
                    let color = "text-muted-foreground";
                    let label = "等待";
                    if (val.status === "passed") { Icon = CheckCircle2; color = "text-green-500"; label = "通过"; }
                    else if (val.status === "failed") { Icon = AlertCircle; color = "text-red-500"; label = "失败"; }
                    else if (val.status === "skipped") { Icon = Circle; color = "text-muted-foreground opacity-50"; label = "跳过"; }

                    return (
                      <div key={key} className="flex flex-col gap-1 border-b border-border/50 pb-3 last:border-0">
                        <div className="flex items-center justify-between gap-2 w-full">
                          <div className="flex items-center gap-2 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${color}`} />
                            <span className="text-sm font-medium truncate">{key}</span>
                          </div>
                          <span className={`text-xs whitespace-nowrap shrink-0 ${color}`}>{label}</span>
                        </div>
                        {val.reason && <div className="text-xs text-muted-foreground pl-6 truncate">{val.reason}</div>}
                      </div>
                    );
                  })}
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
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <Database className="w-5 h-5 text-primary" /> Qlib 特征回写与决策规则
              </h3>
              <button onClick={() => setShowQlib(false)} className="text-muted-foreground hover:text-foreground">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M4.646 4.646a.5.5 0 0 1 .708 0L8 7.293l2.646-2.647a.5.5 0 0 1 .708.708L8.707 8l2.647 2.646a.5.5 0 0 1-.708.708L8 8.707l-2.646 2.647a.5.5 0 0 1-.708-.708L7.293 8 4.646 5.354a.5.5 0 0 1 0-.708z"/>
                </svg>
              </button>
            </div>
            <div className="p-6 overflow-y-auto bg-background">
              <pre className="text-sm font-mono text-muted-foreground whitespace-pre-wrap">
                {resultData?.rules || "暂无规则返回"}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}