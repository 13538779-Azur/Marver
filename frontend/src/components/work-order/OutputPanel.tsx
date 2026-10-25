import { Database } from "lucide-react";

export function OutputPanel({ displayOutputs, displayConfigOutputs, activeNode }: any) {
  return (
    <div className="w-[300px] shrink-0 bg-muted/5 p-6 flex flex-col">
      <div className="h-[44px] flex items-center mb-6 border-b border-border/50">
        <h2 className="text-[16px] font-bold flex items-center gap-2">
          <Database className="w-5 h-5 text-foreground" /> 输出管理
        </h2>
      </div>
      
      <div className="flex-1 space-y-6">
        <div className="p-4 rounded-lg border border-border/50 bg-muted/5">
          <h4 className="text-sm font-bold text-foreground mb-4">1. 工单配置输出</h4>
          <ul className="text-sm text-muted-foreground space-y-3">
            {displayConfigOutputs.map((out: any, idx: number) => (
              <li key={idx} className="flex flex-col gap-1 p-2 -mx-2">
                <div className="flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0"></span>
                  <span>{out.label}</span>
                </div>
                <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary/80 w-max ml-3.5">{out.key}</code>
              </li>
            ))}
            {displayConfigOutputs.length === 0 && (
              <span className="text-sm text-muted-foreground italic">无</span>
            )}
          </ul>
        </div>

        <div className="p-4 rounded-lg border border-border/50 bg-muted/5">
          <h4 className="text-sm font-bold text-foreground mb-4">2. Process 数据输出</h4>
          <ul className="text-sm text-muted-foreground space-y-4">
            {displayOutputs.map((out: any, idx: number) => (
              <li key={idx} className={`flex flex-col gap-1 p-2 -mx-2 rounded-md transition-colors ${activeNode === out.id ? 'bg-blue-500/20 border border-border/50' : ''}`}>
                <div className="flex items-center gap-2">
                  <span className={`w-1.5 h-1.5 rounded-full ${out.type === 'main' ? 'bg-green-400' : 'bg-gray-400'} shrink-0`}></span>
                  <span className={out.type === 'main' ? 'text-foreground font-medium' : 'text-muted-foreground'}>
                    {out.label}
                  </span>
                </div>
                {out.keys && (
                  <div className="flex flex-wrap gap-1.5 ml-3.5 mt-1">
                    {out.keys.map((k: string) => (
                      <code key={k} className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary/80 w-max">
                        {k}
                      </code>
                    ))}
                  </div>
                )}
                {out.key && !out.keys && out.key !== "无" && (
                  <code className="text-xs bg-muted px-1.5 py-0.5 rounded text-primary/80 ml-3.5">{out.key}</code>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
