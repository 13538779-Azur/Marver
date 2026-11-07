import { Plus } from "lucide-react";

interface NodeLibraryProps {
  nodes: any[];
  onAddNode: (node: any) => void;
}

export function NodeLibrary({ nodes, onAddNode }: NodeLibraryProps) {
  return (
    <div className="w-56 bg-card border border-border/50 rounded-xl p-3 overflow-y-auto shrink-0 flex flex-col">
      <h2 className="text-xs font-bold mb-3 px-1 text-muted-foreground uppercase tracking-wider">可用节点</h2>
      <div className="space-y-2">
        {nodes.map((n) => (
          <button
            key={n.key}
            onClick={() => onAddNode(n)}
            className="w-full text-left p-2.5 border border-border/50 rounded-lg hover:bg-muted/50 hover:border-primary/50 transition-all group"
          >
            <div className="flex items-center justify-between">
              <div className="font-bold text-sm text-foreground truncate">{n.display_name}</div>
              <Plus className="w-3.5 h-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <div className="text-[10px] text-muted-foreground mt-1 font-mono truncate">{n.key}</div>
          </button>
        ))}
        {nodes.length === 0 && (
          <div className="text-center text-xs text-muted-foreground py-4">暂无可用节点</div>
        )}
      </div>
    </div>
  );
}
