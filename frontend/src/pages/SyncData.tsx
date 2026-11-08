import { useState, useEffect, useRef } from "react";
import { Database, RefreshCw, Layers } from "lucide-react";
import { Button, Feedback } from "../components/widgets";
import { Play, Square } from "lucide-react";

export function SyncData() {
  const [taskId, setTaskId] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "running" | "success" | "error">("idle");
  const [logs, setLogs] = useState<string[]>(["点击上方按钮开始数据流转..."]);
  
  // 用于自动滚动到底部
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!taskId || status !== "running") return;

    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/sync/status/${taskId}`);
        const data = await res.json();
        
        // 防止后端返回空数组把日志清空
        if (data.logs && data.logs.length > 0) {
          setLogs(data.logs); // 替换整个日志数组
        }

        if (data.status === "success") {
          setStatus("success");
          setTaskId(null);
          setLogs(prev => {
            // 防止重复追加
            if (prev[prev.length - 1]?.includes("✅ 任务执行成功")) return prev;
            return [...prev, "", "✅ 任务执行成功，数据流转结束。"];
          });
        } else if (data.status === "error") {
          setStatus("error");
          setTaskId(null);
          setLogs(prev => {
            if (prev[prev.length - 1]?.includes("❌ 任务执行异常")) return prev;
            return [...prev, "", "❌ 任务执行异常，请检查后台日志。"];
          });
        }
      } catch (err) {
        console.error("查询状态失败", err);
      }
    }, 1500);

    return () => clearInterval(timer);
  }, [taskId, status]);

  // 每次 logs 更新，自动滚到底部
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const handleStop = async () => {
    try {
      const res = await fetch("/api/sync/stop", { method: "POST" });
      if (res.ok) {
        setStatus("error"); // 或者专门加一个 "stopped" 状态
        setLogs(prev => [...prev, "\n🛑 用户手动中止了任务。"]);
        setTaskId(null);
      }
    } catch (err) {
      console.error("停止失败", err);
    }
  };

  const handleRun = async (mode: "fetch" | "sync" | "all") => {
    setStatus("running");
    setLogs(["正在提交任务..."]);
    try {
      const res = await fetch(`/api/sync/run?mode=${mode}`, { method: "POST" });
      if (!res.ok) throw new Error(`HTTP 错误: ${res.status}`);
      const data = await res.json();
      
      if (data.status === "success") {
        setTaskId(data.task_id);
      } else {
        setStatus("error");
        setLogs(prev => [...prev, `❌ 提交失败: ${data.msg}`]);
      }
    } catch (err: any) {
      setStatus("error");
      setLogs(prev => [...prev, `❌ 网络异常: ${err.message}`]);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="border-b border-border/50 pb-6">
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2 text-foreground">
          <Database className="w-6 h-6 text-primary" />
          数据同步中心
        </h1>
      </div>

      <div className="flex items-center gap-3 flex-wrap h-8">
        {status === "running" ? (
          <>
            <Button variant="secondary" onClick={handleStop} icon={<Square className="fill-current" />}>
              中止
            </Button>
            <Feedback status="computing" message="数据同步中..." />
          </>
        ) : (
          <>
            <Button 
              variant="primary" 
              onClick={() => handleRun("all")} 
              icon={<RefreshCw />}
            >
              一键 Fetch + Sync
            </Button>
            
            <Button 
              variant="secondary" 
              onClick={() => handleRun("fetch")} 
              icon={<Play />}
            >
              仅 Fetch
            </Button>
            
            <Button 
              variant="secondary" 
              onClick={() => handleRun("sync")} 
              icon={<Layers />}
            >
              仅 Sync
            </Button>

            {status === "success" && <Feedback status="success" message="同步完成" />}
            {status === "error" && <Feedback status="failed" message="同步失败" />}
          </>
        )}
      </div>

      {/* 终端日志框 */}
      <div className="bg-[#1e1e1e] border border-border/50 rounded-xl overflow-hidden flex flex-col h-[450px]">
        <div className="px-4 py-2 bg-[#2d2d2d] flex items-center border-b border-[#3d3d3d]">
          <span className="text-xs font-mono text-gray-400">同步执行日志</span>
          <div className="ml-auto flex items-center gap-3">
          </div>
        </div>
        
        {/* 渲染整个数组 */}
        <div className="p-4 flex-1 overflow-y-auto font-mono text-sm text-green-400 whitespace-pre-wrap">
          {logs.map((log, idx) => (
            <div key={idx} className="mb-1">{log}</div>
          ))}
          {status === "running" && <span className="animate-pulse inline-block w-2 h-4 bg-green-400 ml-1 align-middle"></span>}
          <div ref={logEndRef} />
        </div>
      </div>
    </div>
  );
}