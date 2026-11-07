import { X, SlidersHorizontal } from "lucide-react";

interface NodeParamsPanelProps {
  node: any;
  schema: any[];
  onChange: (nodeId: string, paramKey: string, value: any) => void;
  onClose: () => void;
}

export function NodeParamsPanel({ node, schema, onChange, onClose }: NodeParamsPanelProps) {
  if (!node) {
    return (
      <div className="w-72 bg-card border border-border/50 rounded-xl p-6 flex flex-col items-center justify-center text-muted-foreground shrink-0">
        <SlidersHorizontal className="w-8 h-8 mb-4 opacity-20" />
        <div className="text-sm">点击左侧节点查看配置</div>
      </div>
    );
  }

  const params = node.data.params || {};

  return (
    <div className="w-72 bg-card border border-border/50 rounded-xl flex flex-col shrink-0 overflow-hidden">
      <div className="h-12 border-b border-border/50 px-4 flex items-center justify-between bg-muted/10">
        <div className="font-bold text-sm text-foreground truncate">{node.data.label}</div>
        <button onClick={onClose} className="p-1 hover:bg-muted rounded text-muted-foreground">
          <X className="w-4 h-4" />
        </button>
      </div>
      
      <div className="p-4 flex-1 overflow-y-auto space-y-4">
        <div className="text-xs text-muted-foreground font-mono bg-muted/30 p-2 rounded">
          ID: {node.id}
        </div>

        {schema.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center mt-10">该节点暂无配置参数</div>
        ) : (
          schema.map((field) => (
            <div key={field.key} className="space-y-1.5">
              <label className="text-xs font-bold text-muted-foreground">{field.label}</label>
              {field.type === "number" ? (
                <input
                  type="number"
                  className="w-full bg-background border border-border/50 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                  value={params[field.key] ?? field.default ?? ""}
                  onChange={(e) => onChange(node.id, field.key, e.target.value === "" ? null : Number(e.target.value))}
                />
              ) : (
                <input
                  type="text"
                  className="w-full bg-background border border-border/50 rounded px-3 py-1.5 text-sm focus:outline-none focus:border-primary"
                  value={params[field.key] ?? field.default ?? ""}
                  onChange={(e) => onChange(node.id, field.key, e.target.value)}
                />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
