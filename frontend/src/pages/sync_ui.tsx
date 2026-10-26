import { useState, useEffect, useRef } from "react";
import { Upload, CheckCircle2, AlertCircle, Loader2, Database, RefreshCw, Terminal } from "lucide-react";

export function SyncData() {
  const [file, setFile] = useState<File | null>(null);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("idle");
  const [logs, setLogs] = useState<string[]>([]);
  const pollingRef = useRef<any>(null);
  const logEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => { logEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  useEffect(() => {
    if (taskId && status !== "success" && status !== "error") {
      pollingRef.current = setInterval(async () => {
        try {
          const res = await fetch(`/api/tasks/${taskId}`);
          const data = await res.json();
          if (data.error || data.status === "error") {
            setStatus("error");
            setLogs(prev => [...prev, `[错误] ${data.error || data.msg}`]);
            clearInterval(pollingRef.current);
            return;
          }
          if (data.msg && (!logs.length || logs[logs.length - 1] !== data.msg)) {
            setLogs(prev => [...prev, data.msg]);
          }
          setStatus(data.status);
          if (data.status === "success") {
            setLogs(prev => [...prev, "🎉 所有数据同步完成！"]);
            clearInterval(pollingRef.current);
          }
        } catch (e) { console.error(e); }
      }, 1000);
    }
    return () => clearInterval(pollingRef.current);
  }, [taskId, status, logs]);

  const handleUpload = async () => {
    if (!file) return;
    setStatus("uploading");
    setLogs(["[系统] 开始上传文件..."]);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch("/api/sync/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (data.status === "success") {
        setTaskId(data.task_id);
        setStatus("pending");
        setLogs(prev => [...prev, "[系统] 文件已上传，等待后端处理..."]);
      } else {
        setStatus("error");
        setLogs(prev => [...prev, `[错误] ${data.msg || "上传失败"}`]);
      }
    } catch (e: any) {
      setStatus("error");
      setLogs(prev => [...prev, `[错误] 网络异常: ${e.message}`]);
    }
  };

  const reset = () => { setFile(null); setTaskId(null); setStatus("idle"); setLogs([]); };
  const isProcessing = ["uploading", "pending", "importing", "calculating"].includes(status);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      {/* 标题区 */}
      <div className="border-b border-border/50 pb-4">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Database className="w-6 h-6 text-primary" /> 数据同步中枢
        </h1>
      </div>

      {/* 操作区 */}
      <div className="bg-card border border-border/50 rounded-xl p-6 shadow-sm">
        {status === "idle" ? (
          <div className="flex flex-col items-center justify-center space-y-5 py-4">
            <div className="flex flex-col items-center text-muted-foreground">
              <Upload className="w-10 h-10 mb-2 opacity-50" />
              <p className="text-sm">请选择一个 SQL 数据文件</p>
            </div>
            
            {/* 输入框与按钮对齐：统一 h-10，强制居中 */}
            <div className="flex items-center justify-center gap-3 w-full max-w-2xl">
              <input 
                type="file" 
                accept=".sql"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="flex-1 h-10 text-sm text-muted-foreground 
                  file:mr-4 file:h-10 file:py-0 file:px-4 file:rounded-l-md file:border-0 
                  file:text-sm file:font-semibold file:bg-primary/10 file:text-primary 
                  hover:file:bg-primary/20 file:cursor-pointer
                  border border-border/50 rounded-md bg-transparent cursor-pointer"
              />
              <button
                onClick={handleUpload}
                disabled={!file}
                className="h-10 px-8 bg-primary text-primary-foreground text-sm font-medium rounded-md disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                导入并计算
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              {isProcessing && <Loader2 className="w-5 h-5 text-primary animate-spin" />}
              {status === "success" && <CheckCircle2 className="w-5 h-5 text-green-500" />}
              {status === "error" && <AlertCircle className="w-5 h-5 text-red-500" />}
              <span className="font-medium">
                {status === "success" ? "同步完成" : status === "error" ? "同步失败" : "系统执行中..."}
              </span>
            </div>
            {(status === "success" || status === "error") && (
              <button 
                onClick={reset} 
                className="flex items-center gap-2 px-4 h-9 bg-muted text-foreground hover:bg-muted/80 text-sm font-medium rounded-md transition-colors"
              >
                <RefreshCw className="w-4 h-4" /> 继续导入
              </button>
            )}
          </div>
        )}
      </div>

      {/* 终端日志区 */}
      {logs.length > 0 && (
        <div className="bg-[#1e1e1e] border border-border/50 rounded-xl overflow-hidden shadow-xl">
          <div className="bg-[#2d2d2d] px-4 py-2 flex items-center gap-2 border-b border-[#3d3d3d]">
            <Terminal className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-mono text-muted-foreground">Sync Engine Logs</span>
          </div>
          <div className="p-4 h-[320px] overflow-y-auto font-mono text-sm space-y-1.5">
            {logs.map((log, i) => (
              <div key={i} className={`${log.includes('[错误]') ? 'text-red-400' : log.includes('🎉') ? 'text-green-400' : 'text-gray-300'}`}>
                <span className="text-gray-500 mr-2">{new Date().toLocaleTimeString([], {hour12: false})}</span>{log}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}
