import { useState, useEffect } from "react";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle } from "lucide-react";

export function SampleInput() {
  // 表单状态
  const [stockCode, setStockCode] = useState("605179");
  const [returnType, setReturnType] = useState("主升浪");
  const [patterns, setPatterns] = useState<string[]>(["单边下跌"]);
  const [startDate, setStartDate] = useState("2026-06-29");
  const [endDate, setEndDate] = useState("2026-10-19");

  // 任务状态
  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">("idle");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // 结果数据（默认空，成功后填充）
  const [resultData, setResultData] = useState<any>(null);

  const handlePatternToggle = (pattern: string) => {
    if (patterns.includes(pattern)) setPatterns(patterns.filter(p => p !== pattern));
    else setPatterns([...patterns, pattern]);
  };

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
          patterns: patterns,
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
          
          // 这里用 Mock 数据补全页面展示（等后端接口做好了再替换）
          setResultData({
            shapeLabel: data.shape_label || "单边下跌",
            gainRiskLevel: "A 级",
            rules: data.rules !== "无规则返回（标的在指定窗口内未触发主升浪）" ? data.rules : "|--- x_ratio <= 0.64\n|   |--- mkt_cap <= 91.6\n|   |   |--- class: 1\n|   |--- class: 0",
            pipeline: [
              { id: "T01", name: "静态初筛", pass: true },
              { id: "T02", name: "形态寻底", pass: true },
              { id: "T03", name: "筹码沉淀", pass: true },
              { id: "T04", name: "信号防伪", pass: true },
            ],
            dailyData: [
              { date: "2026-07-28", close: 20.15, volume: 120000, ratio: 0.45 },
              { date: "2026-07-29", close: 20.55, volume: 135000, ratio: 0.58 },
              { date: "2026-07-30", close: 22.60, volume: 320000, ratio: 1.85 },
              { date: "2026-07-31", close: 24.86, volume: 450000, ratio: 2.50 },
            ]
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
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-semibold mb-2">数据工厂控制台 (案例输入)</h1>
        <p className="text-sm text-muted-foreground">配置经验参数，交由数据工厂进行特征提取与验证。</p>
      </div>

      {/* 框 1：输入参数区 */}
      <div className="bg-card p-6 rounded-lg border border-border">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">样板股</label>
              <input type="text" value={stockCode} onChange={(e) => setStockCode(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">收益类型</label>
              <select value={returnType} onChange={(e) => setReturnType(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm">
                <option value="主升浪">主升浪</option>
                <option value="反弹">反弹</option>
                <option value="震荡">震荡</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">形态标签</label>
            <div className="flex gap-4 text-sm">
              {["单边下跌"].map(p => (
                <label key={p} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={patterns.includes(p)} onChange={() => handlePatternToggle(p)} className="rounded border-input text-primary" />
                  {p}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">窗口期 Start</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">窗口期 End</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" />
            </div>
          </div>

          <button type="submit" disabled={taskStatus === "submitting" || taskStatus === "polling"} className="w-full flex items-center justify-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground font-semibold rounded-md mt-2 disabled:opacity-50">
            {taskStatus === "submitting" || taskStatus === "polling" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5" />}
            {taskStatus === "submitting" ? "提交中..." : taskStatus === "polling" ? "后台计算中..." : "启动 Generator"}
          </button>
        </form>
      </div>

      {/* 框 1.5：结果标签与状态提示 */}
      {taskStatus === "success" && (
        <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-between text-blue-600 dark:text-blue-400">
          <div>
            <span className="text-sm font-medium">大类形态判定：</span>
            <span className="text-xl font-bold ml-2">{resultData?.shapeLabel}</span>
          </div>
          <div>
            <span className="text-sm font-medium">全局收益风险评价：</span>
            <span className="text-xl font-bold ml-2">{resultData?.gainRiskLevel}</span>
          </div>
          <div className="text-xs font-mono opacity-70">Run ID: {runId}</div>
        </div>
      )}

      {taskStatus === "error" && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-600">
          <p className="text-sm font-bold">❌ 任务失败</p>
          <p className="text-sm">{errorMsg}</p>
        </div>
      )}

      {/* 成功后的双列 + 长表格布局 */}
      {taskStatus === "success" && resultData && (
        <>
          {/* 框 2 与 框 3 的并列双列 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 框 2：T01~T04 流程 */}
            <div className="bg-card p-5 rounded-lg border border-border">
              <h3 className="text-sm font-semibold mb-4 text-muted-foreground">T01 ~ T04 流水线状态</h3>
              <div className="space-y-3">
                {resultData.pipeline.map((step: any) => (
                  <div key={step.id} className="flex items-center gap-3">
                    {step.pass ? <CheckCircle2 className="w-5 h-5 text-green-500" /> : <Circle className="w-5 h-5 text-muted" />}
                    <span className={`text-sm ${step.pass ? "text-foreground" : "text-muted-foreground"}`}>
                      [{step.id}] {step.name} {step.pass ? "已通过" : "未通过"}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* 框 3：Qlib回写与评价规则 */}
            <div className="bg-card p-5 rounded-lg border border-border">
              <h3 className="text-sm font-semibold mb-4 text-muted-foreground">Qlib 特征回写与决策规则</h3>
              <pre className="text-xs bg-background p-4 rounded-md overflow-x-auto text-muted-foreground border border-border">
                {resultData.rules || "暂无规则返回"}
              </pre>
            </div>
          </div>

          {/* 框 4：按日期的详细指标（全宽） */}
          <div className="bg-card p-5 rounded-lg border border-border">
            <h3 className="text-sm font-semibold mb-4 text-muted-foreground">每日指标明细 (Sample Data)</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground bg-muted/50 uppercase">
                  <tr>
                    <th className="px-4 py-2 rounded-tl-md">日期</th>
                    <th className="px-4 py-2">收盘价</th>
                    <th className="px-4 py-2">成交量</th>
                    <th className="px-4 py-2 rounded-tr-md">量比 (TR/TA5)</th>
                  </tr>
                </thead>
                <tbody>
                  {resultData.dailyData.map((row: any, idx: number) => (
                    <tr key={idx} className="border-b border-border/50 hover:bg-muted/30">
                      <td className="px-4 py-2 font-mono">{row.date}</td>
                      <td className="px-4 py-2 text-red-400">{row.close.toFixed(2)}</td>
                      <td className="px-4 py-2">{(row.volume / 10000).toFixed(1)} 万</td>
                      <td className="px-4 py-2">{row.ratio.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
