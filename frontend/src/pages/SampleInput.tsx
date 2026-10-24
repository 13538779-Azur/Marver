import { useState, useEffect, useRef } from "react";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle, Database, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Layers, Star } from "lucide-react";
import { ROUNDS_CONFIG } from "../config/pipeline";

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
      <div onClick={() => !disabled && setIsOpen(!isOpen)} className={`flex items-center justify-between w-full h-[42px] cursor-pointer px-1 bg-transparent border-b border-border/50 text-[16px] font-mono text-foreground hover:border-primary transition-colors ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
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

// ==========================================
// 组件：普通结果 (日期/状态)
// ==========================================
function EvalResult({ status, result }: { status: "passed" | "failed" | "relaxed", result: string }) {
  const iconColor = status === "passed" ? "text-green-500" : status === "failed" ? "text-red-500" : "text-amber-500";
  const Icon = status === "passed" ? CheckCircle2 : status === "failed" ? AlertCircle : Circle;
  return (
    <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
      <Icon className={`w-3.5 h-3.5 ${iconColor}`} />
      <span className="text-sm text-foreground font-mono">{result}</span>
    </div>
  );
}

// ==========================================
// 组件：数值轴 (高度锁死32px，完美紧凑)
// ==========================================
function EvalAxis({ data, evalKey, params }: { data: any, evalKey: string, params: any }) {
  const prefix = evalKey.replace("_eval", "");

  const fallbackParams: any = {
    "share_cap_min_limit": 1.0, "share_cap_max_limit": 50.0, "share_cap_ref_low": 2.0, "share_cap_ref_high": 20.0,
    "stage_low_min_limit": 1.0, "stage_low_max_limit": 50.0, "stage_low_ref_low": 2.5, "stage_low_ref_high": 25.0,
    "mkt_cap_min_limit": 0.75, "mkt_cap_max_limit": 240.0, "mkt_cap_ref_low": 10.0, "mkt_cap_ref_high": 60.0
  };
  const p = (params && params[`${prefix}_min_limit`] !== undefined) ? params : fallbackParams;
  
  const min_limit = p[`${prefix}_min_limit`];
  const max_limit = p[`${prefix}_max_limit`];
  const ref_low = p[`${prefix}_ref_low`];
  const ref_high = p[`${prefix}_ref_high`];
  
  const value = data?.value ?? 0;
  const status = data?.status ?? "passed";

  const hasMin = min_limit !== undefined && min_limit !== null;
  const hasMax = max_limit !== undefined && max_limit !== null;
  const hasRefLow = ref_low !== undefined && ref_low !== null;
  const hasRefHigh = ref_high !== undefined && ref_high !== null;
  const hasBothRefs = hasRefLow && hasRefHigh;

  const isOver = hasMax && value > max_limit;
  const isUnder = hasMin && value < min_limit;
  const isInGreen = hasBothRefs && value >= ref_low && value <= ref_high;
  const isInBlue = !isOver && !isUnder && !isInGreen;

  const allVals = [min_limit, max_limit, ref_low, ref_high, value].filter(v => v !== undefined && v !== null) as number[];
  let actualMin = hasMin ? min_limit : Math.min(...allVals);
  let actualMax = hasMax ? max_limit : Math.max(...allVals);
  if (actualMin === actualMax) actualMax = actualMin + 1;

  const range = actualMax - actualMin;
  const displayMin = actualMin - (hasMin ? range * 0.2 : range * 0.1);
  const displayMax = actualMax + (hasMax ? range * 0.2 : range * 0.1);
  const displayTotal = displayMax - displayMin;

  const getPct = (val: number) => Math.max(0, Math.min(100, ((val - displayMin) / displayTotal) * 100));
  
  const minPct = hasMin ? getPct(min_limit) : 0;
  const maxPct = hasMax ? getPct(max_limit) : 100;
  const refLowPct = hasRefLow ? getPct(ref_low) : 0;
  const refHighPct = hasRefHigh ? getPct(ref_high) : 100;
  
  const displayPct = getPct(value);
  const cursorColor = isOver || isUnder ? "bg-red-500" : "bg-foreground";

  let StatusIcon = Circle;
  let iconColor = "text-muted-foreground/50";
  if (isOver || isUnder) { StatusIcon = AlertCircle; iconColor = "text-muted-foreground"; }
  else if (isInGreen) { StatusIcon = CheckCircle2; iconColor = "text-green-500"; }
  else if (isInBlue) { StatusIcon = CheckCircle2; iconColor = "text-blue-500"; }

  return (
    <div className="flex items-center gap-3 w-full max-w-[340px]">
      {/* 图标和文字都在中心线上 */}
      <StatusIcon className={`w-4 h-4 shrink-0 ${iconColor}`} />
      
      <div className="flex flex-col w-full min-w-0">
        {/* 顶部数字 */}
        <div className="flex justify-between items-center h-4 mb-0.5">
          <span className={`text-xs font-mono flex items-center gap-1 ${isOver || isUnder ? 'text-red-500' : isInGreen ? 'text-green-500' : 'text-blue-500'}`}>
            {value.toFixed(2)}
            {isOver && <span className="text-[10px] font-bold">↑</span>}
            {isUnder && <span className="text-[10px] font-bold">↓</span>}
          </span>
        </div>
        
        {/* 进度条 */}
        <div className="relative h-1.5 bg-muted/30 rounded-full w-full my-[2px]">
          {hasMin && <div className="absolute h-full bg-muted-foreground/30 rounded-l-full" style={{ left: `0%`, width: `${minPct}%` }} />}
          <div className="absolute h-full bg-blue-500/50" style={{ left: `${minPct}%`, width: `${maxPct - minPct}%` }} />
          
          {hasBothRefs ? (
            <div className="absolute h-full bg-green-500" style={{ left: `${refLowPct}%`, width: `${refHighPct - refLowPct}%` }} />
          ) : (
            <>
              {hasRefLow && <div className="absolute w-0.5 h-2 bg-green-500 -top-[1px]" style={{ left: `${refLowPct}%` }} />}
              {hasRefHigh && <div className="absolute w-0.5 h-2 bg-green-500 -top-[1px]" style={{ left: `${refHighPct}%` }} />}
            </>
          )}

          {hasMax && <div className="absolute h-full bg-muted-foreground/30 rounded-r-full" style={{ left: `${maxPct}%`, width: `${100 - maxPct}%` }} />}
          <div className={`absolute h-3 w-1 rounded-sm -top-[3px] shadow z-10 ${cursorColor}`} style={{ left: `calc(${displayPct}% - 2px)` }} />
        </div>

        {/* 底部数字 (单行排布，死守高度 12px) */}
        <div className="relative text-[10px] text-muted-foreground font-mono h-3 mt-0.5 w-full">
          {hasMin && <span className="absolute left-0">{min_limit}</span>}
          {hasMax && <span className="absolute right-0">{max_limit}</span>}
          {hasRefLow && <span className="absolute text-green-500/70" style={{ left: `${refLowPct}%`, transform: 'translateX(-50%)' }}>{ref_low}</span>}
          {hasRefHigh && <span className="absolute text-green-500/70" style={{ left: `${refHighPct}%`, transform: 'translateX(-50%)' }}>{ref_high}</span>}
        </div>
      </div>
    </div>
  );
}

export function SampleInput() {
  const [strategyId, setStrategyId] = useState("");
  const [stockName, setStockName] = useState("-");
  const [isCollected, setIsCollected] = useState(false);
  const [workOrderList, setWorkOrderList] = useState<any[]>([]);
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

  // 监听股票代码变化，自动拉取名称
  useEffect(() => {
    if (!stockCode.trim()) {
      setStockName("-");
      setIsCollected(false);
      return;
    }
    // 简单防抖 300ms
    const timer = setTimeout(() => {
      // 查名称
      fetch(`/api/stock_name/${stockCode.trim()}`)
        .then(res => res.json())
        .then(data => {
          if (data.status === "success") setStockName(data.name);
          else setStockName("-");
        })
        .catch(() => setStockName("-"));
        
      // 查是否已收藏
      fetch("/api/case_stocks")
        .then(res => res.json())
        .then(data => {
          if (data.status === "success" && data.data) {
            const exists = data.data.some((item: any) => item.code === stockCode.trim());
            setIsCollected(exists);
          }
        })
        .catch(() => setIsCollected(false));
        
    }, 300);
    return () => clearTimeout(timer);
  }, [stockCode]);

  useEffect(() => {
    // 加载最新交易日，并更新默认窗口期 until
    fetch("/api/latest_date")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success") setEndDate(data.date);
      })
      .catch(err => console.error("获取最新日期失败", err));
  }, []);

  useEffect(() => {
    // 加载工作单列表
    fetch("/api/work_orders")
      .then(res => res.json())
      .then(data => {
        if (data.status === "success" && data.data.length > 0) {
          setWorkOrderList(data.data);
          // 默认选中第一个
          if (!strategyId) setStrategyId(data.data[0].name);
        }
      })
      .catch(err => console.error("加载工单列表失败", err));
  }, []);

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

  const handleSaveCase = async () => {
    if (!stockCode.trim() || stockName === "-") {
      alert("请先输入有效的股票代码并等待名称加载");
      return;
    }
    
    if (isCollected) {
      if (!window.confirm("确定要取消收藏吗？")) return;
      try {
        const res = await fetch(`/api/case_stocks/${stockCode.trim()}`, { method: "DELETE" });
        const data = await res.json();
        if (data.status === "success") {
          setIsCollected(false);
          alert("✅ 已取消收藏");
        } else {
          alert("❌ 取消失败：" + data.msg);
        }
      } catch (err) {
        alert("请求异常");
      }
    } else {
      const tag = window.prompt("请输入收藏标签（如：V型正样本、反例、重点观察）", "V型正样本");
      if (tag === null) return;
      
      try {
        const res = await fetch("/api/case_stocks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: stockCode.trim(), name: stockName, tag: tag || "默认", note: "从前测页收藏" })
        });
        const data = await res.json();
        if (data.status === "success") {
          setIsCollected(true);
          alert("⭐️ 已成功加入案例池！");
        } else {
          alert("❌ 保存失败：" + data.msg);
        }
      } catch (err) {
        alert("请求异常");
      }
    }
  };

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
          strategy_id: strategyId,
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
            features: data.features || {},
            params: {}, 
            metrics: {
              cumGain: data.features?.cumulative_return_total !== undefined ? `${data.features.cumulative_return_total}%` : "xxx",
              cumDays: data.features?.total_gain_days || 0,
              rallyGain: data.features?.rally_cum_gain !== undefined ? `${data.features.rally_cum_gain}%` : "xxx",
              dailyGain: data.features?.rally_daily_avg !== undefined ? `${data.features.rally_daily_avg}%` : "xxx",
              maxDd: data.features?.max_dd !== undefined ? `${data.features.max_dd}%` : "xxx",
              ddDays: data.features?.drawdown_days !== undefined ? data.features.drawdown_days : 0,
              grade: data.features?.rally_A || "未达标" 
            }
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
      
      <div>
        <h1 className="text-[18px]  font-semibold mb-2 flex items-center gap-2 text-foreground">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="currentColor" className="text-primary" viewBox="0 0 16 16">
            <path d="M1 11a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-3zm5-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7zm5-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-2a1 1 0 0 1-1-1V2z"/>
          </svg>
          案例输入 Sample Input
        </h1>
        <p className="text-sm text-muted-foreground">对单支股做基本分类，交由Qlib进行特征提取与聚类。</p>
      </div>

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

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { 
                labelL: "累计涨幅", labelR: "累计天数", 
                valueL: taskStatus === "success" ? resultData.metrics.cumGain : "xxx", 
                valueR: taskStatus === "success" ? `${resultData.metrics.cumDays}天` : "xxx",
                colorL: "text-red-400", colorR: "text-white"
              },
              { 
                labelL: "主升浪涨幅", labelR: "日均涨幅", 
                valueL: taskStatus === "success" ? resultData.metrics.rallyGain : "xxx", 
                valueR: taskStatus === "success" ? resultData.metrics.dailyGain : "xxx",
                colorL: "text-red-400", colorR: "text-red-400"
              },
              { 
                labelL: "最大回撤", labelR: "<-5%回测天数", 
                valueL: taskStatus === "success" ? resultData.metrics.maxDd : "xxx", 
                valueR: taskStatus === "success" ? `${resultData.metrics.ddDays}天` : "xxx",
                colorL: "text-green-400", colorR: "text-white"
              },
              { 
                labelL: "评价", labelR: "", 
                valueL: taskStatus === "success" ? resultData.metrics.grade : "xxx", 
                valueR: "",
                colorL: "text-primary", colorR: ""
              }
            ].map((item, idx) => (
              <div key={idx} className="p-4 rounded-lg border border-border bg-card transition-colors flex flex-col justify-between">
                {/* 标题行：两端对齐 */}
                <div className="flex justify-between w-full text-xs text-muted-foreground mb-2">
                  <span>{item.labelL}</span>
                  <span>{item.labelR}</span>
                </div>
                {/* 数值行：两端对齐，全部大字 */}
                <div className="flex justify-between w-full items-baseline">
                  <span className={`text-[16px] font-bold ${item.colorL}`}>{item.valueL}</span>
                  <span className={`text-[16px] font-bold ${item.colorR}`}>{item.valueR}</span>
                </div>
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
            {/* 三列弹性布局 */}
            <div className="flex flex-col md:flex-row items-stretch relative">
              
              {/* 第一列：树 + 数值轴 */}
              <div className="flex-1 w-full relative pl-4 pr-4">
                {/* 第一列与第二列的分隔线 */}
                <div className="absolute top-0 bottom-0 w-px bg-border/30 z-0" style={{ left: '260px' }}></div>

                {(() => {
                  // 获取当前策略的树状配置 (这里默认取 round1 + round2)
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
                          // 从真实结果中获取主输出
                          const mainVal = sub.mainOutput ? resultData.features?.[sub.mainOutput.key] : null;
                          const displayMainVal = typeof mainVal === 'string' && mainVal.includes('2026') 
                                                  ? mainVal.substring(0, 10) 
                                                  : (mainVal !== undefined && mainVal !== null ? mainVal : "-");

                          return (
                            <div key={idx} className="flex flex-col relative">
                              {/* 主节点 */}
                              <div className="flex items-center relative min-h-[36px]">
                                <div className="absolute -left-[17px] w-3 border-t border-border/30 top-1/2"></div>
                                <div className="flex items-center gap-2 w-[220px] shrink-0 overflow-hidden pr-2">
                                  <Circle className="w-2.5 h-2.5 text-muted-foreground/40 shrink-0" />
                                  <span className="text-sm text-foreground/80 truncate">{sub.label}</span>
                                </div>
                                {/* 主输出的值 */}
                                <div className="flex-1 flex items-center pl-4">
                                  <span className="text-sm font-medium text-primary">{displayMainVal}</span>
                                </div>
                              </div>

                              {/* 辅助输出子节点 */}
                              {sub.children && sub.children.length > 0 && (
                                <div className="pl-6 mt-1 mb-2 space-y-1 border-l border-border/30 ml-1">
                                  {sub.children.map((child: any, cIdx: number) => {
                                    let childVal = resultData.features?.[child.key];
                                    
                                    // 如果未取到值，且是预留节点，直接显示短横线
                                    if (child.label === "预留" || childVal === undefined) {
                                      childVal = "-";
                                    }

                                    return (
                                      <div key={cIdx} className="flex flex-col relative">
                                        <div className="flex items-center gap-2 relative min-h-[28px]">
                                          <div className="absolute -left-[9px] w-2 border-t border-border/30 top-1/2"></div>
                                          <div className="w-1 h-1 rounded-full bg-muted-foreground/20 shrink-0"></div>
                                          <span className="text-xs text-muted-foreground/60 w-[180px] shrink-0">{child.label}</span>
                                          
                                          {/* 在这里渲染具体结果，如果有 evalKey 就渲染数值轴 */}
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

              {/* 真正的贯穿分隔线 */}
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
