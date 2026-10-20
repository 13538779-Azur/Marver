import { useState, useEffect, useRef } from "react";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle, Database, ChevronLeft, ChevronRight, Calendar as CalendarIcon, CheckCircle } from "lucide-react";

// ==========================================
// 自定义交易日历弹窗组件
// ==========================================
function DateGridPicker({ value, onChange, disabled }: { value: string, onChange: (v: string) => void, disabled?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const [viewDate, setViewDate] = useState(() => {
    const d = new Date(value);
    return isNaN(d.getTime()) ? new Date(2026, 5, 1) : new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const currentMonthDays = () => {
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const lastDay = new Date(year, month + 1, 0);
    const days = [];
    for (let d = 1; d <= lastDay.getDate(); d++) {
      const curr = new Date(year, month, d);
      if (curr.getDay() !== 0 && curr.getDay() !== 6) days.push(curr);
    }
    return { days, firstDayOfWeek: new Date(year, month, 1).getDay() };
  };

  const { days, firstDayOfWeek } = currentMonthDays();
  let emptyCells = firstDayOfWeek === 0 ? 0 : firstDayOfWeek - 1;
  if (firstDayOfWeek === 6) emptyCells = 0;

  const handlePrev = (e: React.MouseEvent) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1)); };
  const handleNext = (e: React.MouseEvent) => { e.preventDefault(); setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1)); };

  return (
    <div className="relative" ref={containerRef}>
      <div onClick={() => !disabled && setIsOpen(!isOpen)} className={`flex items-center justify-between w-full h-[42px] cursor-pointer px-4 rounded-lg border border-border bg-card text-[16px] font-mono text-foreground hover:border-primary/50 transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <span>{value}</span>
        <CalendarIcon className="w-4 h-4 text-muted-foreground" />
      </div>
      {isOpen && (
        <div className="absolute top-full left-0 mt-2 z-50 bg-card border border-border rounded-md p-3 w-[220px] shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <button onClick={handlePrev} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronLeft className="w-4 h-4" /></button>
            <span className="text-xs font-semibold">{viewDate.getFullYear()}-{String(viewDate.getMonth() + 1).padStart(2, '0')}</span>
            <button onClick={handleNext} className="p-1 hover:bg-muted rounded text-muted-foreground"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-5 gap-1">
            {Array.from({ length: emptyCells }).map((_, i) => <div key={`empty-${i}`} />)}
            {days.map((d) => {
              const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              const isSelected = dateStr === value;
              return (
                <button key={dateStr} onClick={(e) => { e.preventDefault(); onChange(dateStr); setIsOpen(false); }} className={`text-[11px] py-1.5 rounded transition-colors ${isSelected ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-foreground"}`}>
                  {d.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function SampleInput() {
  // --- 状态持久化恢复 ---
  const [stockCode, setStockCode] = useState(() => sessionStorage.getItem("marver_stockCode") || "605179");
  const [returnType, setReturnType] = useState(() => sessionStorage.getItem("marver_returnType") || "主升浪");
  const [startDate, setStartDate] = useState(() => sessionStorage.getItem("marver_startDate") || "2026-06-29");
  const [endDate, setEndDate] = useState(() => sessionStorage.getItem("marver_endDate") || "2026-10-19");

  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">(
    () => (sessionStorage.getItem("marver_taskStatus") as any) || "idle"
  );
  const [taskId, setTaskId] = useState<string | null>(() => sessionStorage.getItem("marver_taskId"));
  const [runId, setRunId] = useState<string | null>(() => sessionStorage.getItem("marver_runId"));
  const [errorMsg, setErrorMsg] = useState<string | null>(() => sessionStorage.getItem("marver_errorMsg"));
  const [showQlib, setShowQlib] = useState(false);
  
  const [resultData, setResultData] = useState<any>(() => {
    const saved = sessionStorage.getItem("marver_resultData");
    return saved ? JSON.parse(saved) : null;
  });

  // --- 状态同步到 sessionStorage ---
  useEffect(() => {
    sessionStorage.setItem("marver_stockCode", stockCode);
    sessionStorage.setItem("marver_returnType", returnType);
    sessionStorage.setItem("marver_startDate", startDate);
    sessionStorage.setItem("marver_endDate", endDate);
    sessionStorage.setItem("marver_taskStatus", taskStatus);
    if (taskId) sessionStorage.setItem("marver_taskId", taskId); else sessionStorage.removeItem("marver_taskId");
    if (runId) sessionStorage.setItem("marver_runId", runId); else sessionStorage.removeItem("marver_runId");
    if (errorMsg) sessionStorage.setItem("marver_errorMsg", errorMsg); else sessionStorage.removeItem("marver_errorMsg");
    if (resultData) sessionStorage.setItem("marver_resultData", JSON.stringify(resultData)); else sessionStorage.removeItem("marver_resultData");
  }, [stockCode, returnType, startDate, endDate, taskStatus, taskId, runId, errorMsg, resultData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskStatus("submitting");
    setErrorMsg(null);
    setResultData(null);
    setRunId(null);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codes: [stockCode.trim()],
          target_return: returnType, 
          patterns: ["单边下跌"],
          start_date: startDate,
          end_date: endDate,
        }),
      });

      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      const data = await res.json();
      setTaskId(data.task_id);
      setTaskStatus("polling");
    } catch (err: any) {
      setErrorMsg(err.message || "提交失败");
      setTaskStatus("error");
    }
  };

  useEffect(() => {
    if (taskStatus !== "polling" || !taskId) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/tasks/${taskId}`);
        if (!res.ok) throw new Error("查询状态失败");
        const data = await res.json();

        if (data.status === "success") {
          setTaskStatus("success");
          setRunId(data.run_id);
          setResultData({
            shapeLabel: data.shape_label || "未知",
            rules: data.rules || "无规则返回",
            pipeline: data.pipeline || { error: "后端未返回 pipeline" },
            metrics: { cumGain: "+35.2%", dailyGain: "1.8%, n", maxDd: "-8.5%", grade: "A" }
          });
          clearInterval(interval);
        } else if (data.status === "failed") {
          setTaskStatus("error");
          setErrorMsg(data.error || "后台计算失败");
          clearInterval(interval);
        }
      } catch (err) {
        console.error("轮询错误", err);
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [taskStatus, taskId]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-8">
      
      {/* 区域 A：顶部标题区 */}
      <div>
        <h1 className="text-2xl font-semibold mb-2 flex items-center gap-2 text-foreground">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
            <path d="M1 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-3zm5-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7zm5-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V2z"/>
          </svg>
          案例输入 Sample Input
        </h1>
        <p className="text-sm text-muted-foreground">对单支股做基本分类，交由Qlib进行特征提取与聚类。</p>
      </div>

      {/* 区域 B：输入表单 */}
      <div>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="text-sm text-muted-foreground mb-1">code</div>
              <input type="text" value={stockCode} onChange={(e) => setStockCode(e.target.value)} disabled={taskStatus === "polling" || taskStatus === "submitting"} className="text-[16px] font-mono text-foreground bg-transparent w-full focus:outline-none border-transparent h-7" />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">name</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">{taskStatus === "success" ? "一鸣食品" : "-"}</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">主形态</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">单边下跌</div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">子形态</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">(qlib回写)</div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "主升浪涨幅", value: taskStatus === "success" ? resultData.metrics.cumGain : "xxx", color: "text-red-400" },
              { label: "日均涨幅", value: taskStatus === "success" ? resultData.metrics.dailyGain : "xxx, n", color: "text-red-400" },
              { label: "最大回撤", value: taskStatus === "success" ? resultData.metrics.maxDd : "xxx", color: "text-green-400" },
              { label: "综合评级", value: taskStatus === "success" ? resultData.metrics.grade : "xxx", color: "text-primary" }
            ].map((item, idx) => (
              <div key={idx} className="p-4 rounded-lg border border-border bg-card transition-colors">
                <div className="text-xs text-muted-foreground mb-2">{item.label}</div>
                <div className={`text-xl font-bold ${item.color}`}>{item.value}</div>
              </div>
            ))}
          </div>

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
            <div className="flex justify-end">
              <button type="submit" disabled={taskStatus === "submitting" || taskStatus === "polling"} className={`w-full h-[42px] px-8 font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${taskStatus === "success" ? "bg-muted border border-border text-muted-foreground hover:bg-muted/80 cursor-pointer" : "bg-primary text-primary-foreground hover:bg-primary/90"}`}>
                {taskStatus === "submitting" || taskStatus === "polling" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                {taskStatus === "submitting" ? "提交中..." : taskStatus === "polling" ? "计算中..." : "Generator"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 区域 D：步骤与关键指标 */}
      {taskStatus === "success" && resultData && (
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              
              {/* 第一列：纯文字树状结构 */}
              <div className="space-y-6 pr-4">
                {(() => {
                  const stepGroups = [
                    {
                      title: "1 基本评估",
                      subSteps: [
                        { label: "流通股本" },
                        { label: "阶段低价" },
                        { label: "流通市值" }
                      ]
                    },
                    {
                      title: "2 形态拆解",
                      subSteps: [
                        { label: "找锚点日 D0x" },
                        { label: "MA60拐点日 D1", children: ["下行天数"] },
                        { label: "找地量日 D2", children: ["TAn，n=", "下行天数"] },
                        { label: "找信号日 D3", children: ["特征A", "特征B", "特征U"] },
                        { label: "找买入日 D_best", children: ["特征A", "特征B", "特征U"] },
                        { label: "S06-启动形态", children: ["特征A", "特征B", "特征U"] },
                        { label: "S07-高点形态", children: ["特征A", "特征B", "特征U"] }
                      ]
                    },
                    {
                      title: "3 阶段划分",
                      subSteps: [ { label: "待补充..." }, { label: "待补充..." }, { label: "待补充..." } ]
                    },
                    {
                      title: "4 升维分析",
                      subSteps: [ { label: "待补充..." }, { label: "待补充..." }, { label: "待补充..." } ]
                    }
                  ];

                  return stepGroups.map((group) => (
                    <div key={group.title} className="flex flex-col">
                      <div className="flex items-center gap-2 mb-3">
                        <Circle className="w-4 h-4 text-muted-foreground/50" />
                        <span className="text-sm font-bold text-muted-foreground">{group.title}</span>
                      </div>
                      
                      <div className="pl-4 space-y-2 border-l border-border/50 ml-2">
                        {group.subSteps.map((sub, idx) => (
                          <div key={idx} className="flex flex-col relative">
                            <div className="flex items-center gap-2 relative">
                              <div className="absolute -left-[17px] w-3 border-t border-border/50 top-1/2"></div>
                              <Circle className="w-2.5 h-2.5 text-muted-foreground/40 shrink-0" />
                              <span className="text-sm text-foreground/80">{sub.label}</span>
                            </div>
                            {sub.children && (
                              <div className="pl-6 mt-1.5 space-y-1.5 border-l border-border/30 ml-1">
                                {sub.children.map((child, cIdx) => (
                                  <div key={cIdx} className="flex items-center gap-2 relative">
                                    <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                                    <div className="w-1 h-1 rounded-full bg-muted-foreground/20 shrink-0"></div>
                                    <span className="text-xs text-muted-foreground/60">{child}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ));
                })()}
              </div>

              {/* 第二列：状态与结果 / 数轴 */}
              <div className="border-l border-r border-border/30 px-6 space-y-8">
                
                {/* 类型 A：通过型（带结果） */}
                <div className="space-y-4">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">门槛与结果</h4>
                  
                  {/* 这里用假数据渲染几个示例，等后端补齐了对应关系后，再映射真实数据 */}
                  <div className="flex items-center gap-3">
                    <span className="text-green-500 text-lg">✅</span>
                    <span className="text-sm text-foreground">找锚点日 D0x：<span className="text-primary font-mono font-medium">2026-06-29</span></span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-green-500 text-lg">✅</span>
                    <span className="text-sm text-foreground">MA60拐点日 D1：<span className="text-primary font-mono font-medium">2026-01-20</span></span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-green-500 text-lg">✅</span>
                    <span className="text-sm text-foreground">找地量日 D2：<span className="text-primary font-mono font-medium">2026-04-13</span></span>
                  </div>
                </div>

                {/* 类型 B：评估型（数轴） */}
                <div className="space-y-6 pt-4 border-t border-border/30">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-4">区间评估</h4>
                  
                  {/* 数轴示例 1：流通股本 */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>流通股本</span>
                      <span className="text-green-500 font-medium">合理</span>
                    </div>
                    <div className="relative h-2 bg-muted rounded-full flex">
                      <div className="w-1/4 bg-red-500/20 rounded-l-full" />
                      <div className="w-2/4 bg-green-500/40 border-x border-green-500" />
                      <div className="w-1/4 bg-red-500/20 rounded-r-full" />
                      {/* 指示器 */}
                      <div className="absolute top-1/2 -translate-y-1/2 left-[45%] w-1.5 h-4 bg-green-500 rounded-full shadow" />
                    </div>
                    <div className="flex justify-between text-[10px] text-muted-foreground/60 px-1">
                      <span>超下限</span>
                      <span>合理区间</span>
                      <span>超上限</span>
                    </div>
                  </div>

                  {/* 数轴示例 2：阶段低价 */}
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>阶段低价</span>
                      <span className="text-red-500 font-medium">超下限</span>
                    </div>
                    <div className="relative h-2 bg-muted rounded-full flex">
                      <div className="w-1/4 bg-red-500/20 rounded-l-full" />
                      <div className="w-2/4 bg-green-500/20 border-x border-border" />
                      <div className="w-1/4 bg-red-500/20 rounded-r-full" />
                      {/* 指示器 */}
                      <div className="absolute top-1/2 -translate-y-1/2 left-[10%] w-1.5 h-4 bg-red-500 rounded-full shadow" />
                    </div>
                  </div>
                </div>

              </div>

              {/* 第三列：防伪校验 */}
              <div className="space-y-4 pl-2">
                <h3 className="text-sm font-semibold mb-4 text-muted-foreground flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" /> 防伪校验
                </h3>
                <div className="space-y-2">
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
                      <div key={key} className="flex flex-col gap-1 border-b border-border/50 pb-2 mb-2 last:border-0">
                        <div className="flex items-center gap-2">
                          <Icon className={`w-4 h-4 ${color}`} />
                          <span className="text-sm font-medium">{key}</span>
                          <span className={`text-xs ml-auto ${color}`}>{label}</span>
                        </div>
                        {val.reason && <div className="text-xs text-muted-foreground pl-6">{val.reason}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Qlib 结论 弹窗 */}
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
