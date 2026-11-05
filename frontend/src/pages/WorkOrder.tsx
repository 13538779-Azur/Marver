import { useState } from "react";
import { Play, Settings } from "lucide-react";

function DagTestConsole() {
  const [jsonStr, setJsonStr] = useState(`{
  "nodes": [
    {"id": "n1", "type": "fetch_data", "params": {"code": "600272"}},
    {"id": "n2", "type": "find_d0", "params": {}},
    {"id": "n3", "type": "find_d5", "params": {}},
    {"id": "n4", "type": "calc_return", "params": {}}
  ],
  "edges": [
    {"source": "n1", "target": "n2"},
    {"source": "n2", "target": "n3"},
    {"source": "n3", "target": "n4"}
  ]
}`);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handleRun = async () => {
    setLoading(true);
    setResult(null);
    try {
      const parsedJson = JSON.parse(jsonStr);
      const res = await fetch("/api/dag/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsedJson),
      });
      const data = await res.json();
      setResult(data);
    } catch (err: any) {
      setResult({ status: "error", msg: "JSON 格式错误或网络异常: " + err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="border border-border/50 bg-card rounded-xl p-6 shadow-sm flex flex-col h-[calc(100vh-12rem)]">
      <div className="flex gap-6 flex-1 min-h-0">
        {/* 左侧：JSON 输入区 */}
        <div className="flex-1 flex flex-col">
          <div className="text-sm font-bold text-foreground mb-2 flex items-center justify-between">
            <span>DAG JSON 配置</span>
            <button
              onClick={handleRun}
              disabled={loading}
              className="px-4 py-1.5 bg-primary text-primary-foreground text-sm font-bold rounded-md flex items-center gap-2 hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              <Play className="w-4 h-4" /> {loading ? "执行中..." : "发送并执行"}
            </button>
          </div>
          <textarea
            className="w-full flex-1 p-4 text-sm font-mono bg-background border border-border/50 rounded-lg focus:outline-none focus:border-primary/50 resize-none"
            value={jsonStr}
            onChange={(e) => setJsonStr(e.target.value)}
            placeholder="输入 DAG JSON..."
          />
        </div>

        {/* 右侧：执行结果区 */}
        <div className="flex-1 flex flex-col">
          <div className="text-sm font-bold text-foreground mb-2">执行反馈</div>
          <div className="flex-1 bg-[#1e1e1e] rounded-lg border border-border/50 p-4 overflow-y-auto">
            <pre className="text-sm font-mono text-green-400 whitespace-pre-wrap">
              {result ? JSON.stringify(result, null, 2) : "等待执行..."}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

export function WorkOrderEditor() {
  return (
    <div className="p-6 max-w-[1400px] mx-auto flex flex-col space-y-6 h-screen">
      {/* 顶部标题栏 */}
      <div className="flex items-center gap-4 border-b border-border/50 pb-4 shrink-0">
        <div>
          <h1 className="text-[18px] font-bold flex items-center gap-2">
            <Settings className="w-6 h-6 text-primary" /> DAG 流程编排工作台
          </h1>
          <p className="text-sm text-muted-foreground mt-1">基于 JSON 的数据流引擎调试</p>
        </div>
      </div>

      {/* 核心调试区 */}
      <DagTestConsole />
    </div>
  );
}