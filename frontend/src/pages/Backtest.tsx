import { useState, useEffect } from "react";
import { Loader2, Play } from "lucide-react";

export function Backtest() {
  // 表单状态
  const [codes, setCodes] = useState("605179\n600127");
  const [patterns, setPatterns] = useState("底部回踩, 主升浪");
  const [targetReturn, setTargetReturn] = useState("10%");
  const [startDate, setStartDate] = useState("2026-06-29"); // 匹配底层默认逻辑
  const [endDate, setEndDate] = useState("2026-10-19");

  // 任务状态
  const [taskStatus, setTaskStatus] = useState<"idle" | "submitting" | "polling" | "success" | "error">("idle");
  const [taskId, setTaskId] = useState<string | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [rules, setRules] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTaskStatus("submitting");
    setErrorMsg(null);
    setRunId(null);
    setRules(null);

    try {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codes: codes.split("\n").map((c) => c.trim()).filter(Boolean),
          target_return: targetReturn,
          patterns: patterns.split(",").map((p) => p.trim()),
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
          setRules(data.rules);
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
    <div className="p-6 max-w-4xl">
      <h1 className="text-2xl font-semibold mb-2">数据工厂控制台 (回测研究)</h1>
      <p className="text-sm text-muted-foreground mb-6">
        在此输入先验参数，提交后由后台 Qlib 引擎进行批量试算。
      </p>

      <form onSubmit={handleSubmit} className="space-y-4 bg-card p-6 rounded-lg border border-border">
        <div>
          <label className="block text-sm font-medium mb-1">股票池 (每行一个代码)</label>
          <textarea
            value={codes}
            onChange={(e) => setCodes(e.target.value)}
            className="w-full h-24 p-3 bg-background border border-input rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={taskStatus === "submitting" || taskStatus === "polling"}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">形态标签</label>
            <input type="text" value={patterns} onChange={(e) => setPatterns(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" disabled={taskStatus === "submitting" || taskStatus === "polling"} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">收益目标</label>
            <input type="text" value={targetReturn} onChange={(e) => setTargetReturn(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" disabled={taskStatus === "submitting" || taskStatus === "polling"} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">窗口期 Start</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" disabled={taskStatus === "submitting" || taskStatus === "polling"} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">窗口期 End</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full p-2 bg-background border border-input rounded-md text-sm" disabled={taskStatus === "submitting" || taskStatus === "polling"} />
          </div>
        </div>

        <button
          type="submit"
          disabled={taskStatus === "submitting" || taskStatus === "polling"}
          className="mt-4 flex items-center justify-center gap-2 px-6 py-2 bg-primary text-primary-foreground font-medium rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {taskStatus === "submitting" ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> 提交中...</>
          ) : taskStatus === "polling" ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> 后台计算中...</>
          ) : (
            <><Play className="w-4 h-4" /> 启动 Generator</>
          )}
        </button>
      </form>

      {/* 结果反馈区 */}
      {taskStatus === "success" && (
        <div className="mt-6 space-y-4">
          <div className="p-4 bg-green-500/10 border border-green-500/20 rounded-lg text-green-600 dark:text-green-400">
            <h3 className="font-semibold mb-1">✅ 任务执行成功！</h3>
            <p className="text-sm">Task ID: {taskId}</p>
            <p className="text-sm font-mono mt-1">Run ID: {runId}</p>
          </div>
          
          <div className="p-4 bg-card border border-border rounded-lg">
            <h3 className="font-semibold mb-2">🌲 机器提取的规则</h3>
            <pre className="text-xs bg-background p-4 rounded-md overflow-x-auto border border-border text-muted-foreground">
              {rules || "无规则返回"}
            </pre>
          </div>
        </div>
      )}

      {taskStatus === "error" && (
        <div className="mt-6 p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-600 dark:text-red-400">
          <h3 className="font-semibold mb-1">❌ 任务失败</h3>
          <p className="text-sm">{errorMsg}</p>
        </div>
      )}
    </div>
  );
}
