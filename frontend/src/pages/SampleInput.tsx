import { useState, useEffect, useRef } from "react";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle, Database, ChevronLeft, ChevronRight, Calendar as CalendarIcon } from "lucide-react";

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

  // 点击外部关闭弹窗
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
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

  const handlePrev = (e: React.MouseEvent) => {
    e.preventDefault();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };
  const handleNext = (e: React.MouseEvent) => {
    e.preventDefault();
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  return (
    <div className="relative" ref={containerRef}>
      {/* 触发器：无边框文本 + 小日历图标 */}
      <div 
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={`flex items-center justify-between w-full cursor-pointer text-[16px] font-mono text-foreground hover:text-primary transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
      >
        <span>{value}</span>
        <CalendarIcon className="w-4 h-4 text-muted-foreground" />
      </div>

      {/* 悬浮日历面板 */}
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
                <button
                  key={dateStr}
                  onClick={(e) => { e.preventDefault(); onChange(dateStr); setIsOpen(false); }}
                  className={`text-[11px] py-1.5 rounded transition-colors ${
                    isSelected ? "bg-primary text-primary-foreground font-bold" : "hover:bg-muted text-foreground"
                  }`}
                >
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
  const [stockCode, setStockCode] = useState("605179");
  const [returnType, setReturnType] = useState("主升浪");
  const [startDate, setStartDate] = useState("2026-06-29");
  const [endDate, setEndDate] = useState("2026-10-19");

  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">("idle");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultData, setResultData] = useState<any>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskStatus("submitting");
    setErrorMsg(null);
    setResultData(null);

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
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      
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
          
          {/* 第一行：code / name / 主形态 / 子形态 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div>
              <div className="text-sm text-muted-foreground mb-1">code</div>
              <input 
                type="text" 
                value={stockCode} 
                onChange={(e) => setStockCode(e.target.value)} 
                disabled={taskStatus === "polling" || taskStatus === "success"}
                className="text-[16px] font-mono text-foreground bg-transparent w-full focus:outline-none border-transparent" 
              />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">name</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">
                {taskStatus === "success" ? "一鸣食品" : "-"}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">主形态</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">
                单边下跌
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">子形态</div>
              <div className="text-[16px] font-semibold text-foreground h-7 flex items-center">
                (qlib回写)
              </div>
            </div>
          </div>

          {/* 第二行：收益 4 列 (字体20px) */}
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

          {/* 第三行：窗口期 & Generator */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
            <div>
              <div className="text-sm text-muted-foreground mb-2">窗口期 from</div>
              <DateGridPicker value={startDate} onChange={setStartDate} disabled={taskStatus === "polling" || taskStatus === "success"} />
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-2">窗口期 until</div>
              <DateGridPicker value={endDate} onChange={setEndDate} disabled={taskStatus === "polling" || taskStatus === "success"} />
            </div>
            <div></div>
            <div className="flex justify-end pb-1">
              <button 
                type="submit" 
                disabled={taskStatus === "submitting" || taskStatus === "polling" || taskStatus === "success"} 
                className={`w-full px-8 py-2.5 font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${
                  taskStatus === "success" ? "bg-transparent text-transparent opacity-0 cursor-default" : "bg-primary text-primary-foreground hover:bg-primary/90"
                }`}
              >
                {taskStatus === "submitting" || taskStatus === "polling" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
                {taskStatus === "submitting" ? "提交中..." : taskStatus === "polling" ? "计算中..." : "Generator"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* 区域 D：提取流程与各步骤详细 */}
      {taskStatus === "success" && resultData && (
        <div className="space-y-6 pt-6 border-t border-border/50">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            {/* 内联 Bootstrap 的 graph-up-arrow 图标 */}
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
              <path fillRule="evenodd" d="M0 0h1v15h15v1H0zm10 3.5a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 .5.5v4a.5.5 0 0 1-1 0V4.9l-3.613 4.417a.5.5 0 0 1-.74.037L7.06 6.767l-3.656 5.027a.5.5 0 0 1-.808-.588l4-5.5a.5.5 0 0 1 .758-.06l2.609 2.61L13.445 4H10.5a.5.5 0 0 1-.5-.5"/>
            </svg>
            步骤与关键指标
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-5 rounded-lg border border-border bg-card">
              <div className="space-y-2 max-h-[400px] overflow-y-auto pr-2">
                {Object.entries(resultData.pipeline).map(([key, val]: any) => {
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
            <div className="p-5 rounded-lg border border-border bg-card">
              <h3 className="text-sm font-semibold mb-4 text-muted-foreground flex items-center gap-2">
                <Database className="w-4 h-4" /> Qlib 特征回写与决策规则
              </h3>
              <pre className="text-xs bg-background p-4 rounded-md overflow-x-auto text-muted-foreground border border-border h-[400px]">
                {resultData.rules || "暂无规则返回"}
              </pre>
            </div>
          </div>
        </div>
      )}

      {taskStatus === "error" && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-600">
          <p className="text-sm font-bold">❌ 任务失败</p>
          <p className="text-sm">{errorMsg}</p>
        </div>
      )}
    </div>
  );
}
