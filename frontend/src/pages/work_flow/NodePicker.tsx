/**
 * NodePicker —— 左侧可选节点（常驻面板）
 */
import { Blocks, Plus } from "lucide-react";
import { CodeTag } from "@/widgets";
import { Panel } from "@/containers/Panel";

export function NodePicker({
  nodes,
  loading,
  error,
  onAdd,
  inCanvas,
}: {
  nodes: any[];
  loading?: boolean;
  error?: string | null;
  onAdd: (key: string) => void;
  inCanvas?: (key: string) => boolean;
}) {
  return (
    <Panel placement="inline" className="w-64 h-full flex flex-col overflow-hidden">
      <div className="flex items-center gap-2 p-3 border-b border-border/50 shrink-0">
        <Blocks className="w-(--icon) h-(--icon) shrink-0 text-primary" />
        <span className="item-title">可选节点</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
        {loading && <div className="sans-note">加载中…</div>}
        {error && <div className="sans-note text-destructive">{error}</div>}
        {!loading && !error && nodes.length === 0 && <div className="sans-note">没有可选节点</div>}

        {nodes.map(n => {
          const used = inCanvas?.(n.key);
          return (
            <div
              key={n.key}
              onClick={() => { if (!used) onAdd(n.key); }}
              title={used ? "已在画布中" : "加入画布"}
              className={`card-slot card-slot--tight flex flex-col gap-1 ${used ? "disabled" : "hover cursor-pointer"}`}
            >
              <div className="flex items-center justify-between gap-2 w-full min-w-0">
                <span className="text-xs font-bold text-foreground truncate">{n.display_name}</span>
                {used ? <span className="sans-note shrink-0">已放</span> : <Plus className="w-(--icon) h-(--icon) text-muted-foreground shrink-0" />}
              </div>
              <CodeTag>{n.key}</CodeTag>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}