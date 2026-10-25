import { Database, RefreshCw } from "lucide-react";
import { useState } from "react";

export function SyncData() {
  const [syncing, setSyncing] = useState(false);

  const handleSync = () => {
    setSyncing(true);
    setTimeout(() => {
      setSyncing(false);
      alert("✅ 数据同步模拟完成！(待接入后端 sync.py)");
    }, 1500);
  };

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-[18px] font-semibold mb-2 flex items-center gap-2">
          <Database className="w-6 h-6 text-primary" />
          数据导入与同步
        </h1>
        <p className="text-sm text-muted-foreground">管理底层行情数据的增量同步与清洗。</p>
      </div>

      <div className="bg-card p-6 rounded-lg border border-border">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground mb-1">全市场日线数据同步</h3>
            <p className="text-sm text-muted-foreground">从源表同步最新的日线行情、换手率、均线等数据到本地宽表。</p>
          </div>
          <button 
            onClick={handleSync} 
            disabled={syncing}
            className="flex items-center gap-2 px-6 py-2 bg-primary text-primary-foreground rounded-md text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "同步中..." : "开始同步"}
          </button>
        </div>
      </div>
    </div>
  );
}
