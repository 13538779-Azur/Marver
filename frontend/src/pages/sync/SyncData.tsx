import { runSync, stopSync, syncStatus, latestDate } from "../../services/serviceSyncData";
import { DateGridPicker } from "@/widgets/selects/DateGridPicker";
import type { DoState } from "@/types/typesStateLight";
import { Page } from "@/containers/Page";
import { OutputPanel } from "../../containers/OutputPanel";
import { useState, useEffect } from "react";
import { RefreshCw, Layers } from "lucide-react";
import { Button, Feedback } from "@/widgets";
import { Play, Square } from "lucide-react";

/** 连续同类进度行只保留最后一条：数字抹掉得“结构键”，键相同且含 ⏳ 即覆盖 */
const progressKey = (line: string) => line.replace(/\d+/g, "#");

function collapseProgress(logs: string[]): string[] {
  const out: string[] = [];
  for (const line of logs) {
    const key = progressKey(line);
    if (line.includes("⏳") && out.length && progressKey(out[out.length - 1]) === key) {
      out[out.length - 1] = line;
    } else {
      out.push(line);
    }
  }
  return out;
}

export function SyncData() {
  const [taskId, setTaskId] = useState<string | null>(null);
  const [status, setStatus] = useState<DoState>("idle");
  const [logs, setLogs] = useState<string[]>(["点击上方按钮开始数据流转..."]);
  const [lastDate, setLastDate] = useState<string | null>(null);

  useEffect(() => {
    latestDate()
      .then((r) => { if (r?.status === "success") setLastDate(r.date ?? null); })
      .catch(() => {});
  }, [status]);
  

  useEffect(() => {
    if (!taskId || status !== "doing") return;

    const timer = setInterval(async () => {
      try {
        const data = await syncStatus(taskId);
        
        // 防止后端返回空数组把日志清空
        if (data.logs && data.logs.length > 0) {
          setLogs(data.logs); // 替换整个日志数组
        }

        if (data.status === "success") {
          setStatus("done");
          setTaskId(null);
          setLogs(prev => {
            // 防止重复追加
            if (prev[prev.length - 1]?.includes("✅ 任务执行成功")) return prev;
            return [...prev, "", "✅ 任务执行成功，数据流转结束。"];
          });
        } else if (data.status === "error") {
          setStatus("failed");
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

  const handleStop = async () => {
    try {
      await stopSync();
      {
        setStatus("failed"); // 或者专门加一个 "stopped" 状态
        setLogs(prev => [...prev, "\n🛑 用户手动中止了任务。"]);
        setTaskId(null);
      }
    } catch (err) {
      console.error("停止失败", err);
    }
  };

  const handleRun = async (mode: "fetch" | "sync" | "all") => {
    setStatus("doing");
    setLogs(["正在提交任务..."]);
    try {
      const data = await runSync(mode);
      
      if (data.status === "success") {
        setTaskId(data.task_id);
      } else {
        setStatus("failed");
        setLogs(prev => [...prev, `❌ 提交失败: ${data.msg}`]);
      }
    } catch (err: any) {
      setStatus("failed");
      setLogs(prev => [...prev, `❌ 网络异常: ${err.message}`]);
    }
  };

  const visibleLogs = collapseProgress(logs);

  return (
      <Page 
        page="SyncData"
        bar={{
          start: (
          <div className="flex items-center gap-md flex-wrap">
          {status === "doing" ? (
            <>
              <Button variant="secondary" onClick={handleStop} icon={<Square className="fill-current" />}>
                中止
              </Button>
              <Feedback status="doing" message="数据同步中..." />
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

              {status === "done" && <Feedback status="done" message="同步完成" />}
              {status === "failed" && <Feedback status="failed" message="同步失败" />}
            </>
          )}
          </div>
        ),
          end: (
            <div className="flex items-center gap-micro">
              <span className="mono-muted">最后入库时间 {lastDate ?? "—"}</span>
              <DateGridPicker
                value={lastDate ?? ""}
                onChange={() => {}}
                readOnly
                compact
                okUntil={lastDate ?? undefined}
              />
            </div>
          )
        }}
      >

      <OutputPanel title="同步执行日志" status={status}>
        <div className="space-y-micro">
          {visibleLogs?.map((log, idx) => (
            <div key={idx} className="font-mono text-sm whitespace-pre-wrap">{log}</div>
          ))}
        </div>
      </OutputPanel>
    </Page>
    );
}