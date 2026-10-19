import { useState, useEffect } from "react";
import { Loader2, Play, CheckCircle2, Circle, AlertCircle } from "lucide-react";

export function SampleInput() {
  const [stockCode, setStockCode] = useState("605179");
  const [returnType, setReturnType] = useState("主升浪");
  const [patterns, setPatterns] = useState<string[]>(["单边下跌"]);
  const [startDate, setStartDate] = useState("2026-06-29");
  const [endDate, setEndDate] = useState("2026-10-19");

  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">("idle");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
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
          
          // 直接把后端返回的数据挂上去
          setResultData({
            shapeLabel: data.shape_label || "未知",
            gainRiskLevel: data.rules && data.rules !== "未提取到有效规则" ? "A 级" : "未评级",
            rules: data.rules || "无规则返回",
            pipeline: data.pipeline || { error: "后端未返回 pipeline" }, // 确保一定有值展示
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
        <h1 className="text-2xl font-semibold mb-2">数据工厂控制台 (前测研究)</h1>
        <p className="text-sm text-muted-foreground">配置经验参数，交由数据工厂进行特征提取与验证。</p>
      </div>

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
              </select>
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

      {taskStatus === "success" && resultData && (
        <div className="space-y-6">
          <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-between text-blue-600 dark:text-blue-400">
            <div>
              <span className="text-sm font-medium">大类形态判定：</span>
              <span className="text-xl font-bold ml-2">{resultData.shapeLabel}</span>
            </div>
            <div>
              <span className="text-sm font-medium">全局收益风险评价：</span>
              <span className="text-xl font-bold ml-2">{resultData.gainRiskLevel}</span>
            </div>
            <div className="text-xs font-mono opacity-70">Run ID: {runId}</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* 框 2：真实流水线状态 */}
            <div className="bg-card p-5 rounded-lg border border-border">
              <h3 className="text-sm font-semibold mb-4 text-muted-foreground">流水线状态</h3>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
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

            {/* 框 3：Qlib 规则 */}
            <div className="bg-card p-5 rounded-lg border border-border">
              <h3 className="text-sm font-semibold mb-4 text-muted-foreground">Qlib 特征回写与决策规则</h3>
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
