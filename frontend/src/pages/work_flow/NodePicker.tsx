/**
 * NodePicker —— 左侧可选节点（纯显示）
 * 无搜索框；每个节点一个框；已在画布中的置灰不给放。
 * 事件向上抛：onAdd(key)。
 */
import { Blocks, Plus } from "lucide-react";

import { CodeTag } from "@/widgets";
import { SideDrawer } from "@/containers/SideDrawer";

export function NodePicker({
  open,
  onOpen,
  onClose,
  nodes,
  loading,
  error,
  onAdd,
  inCanvas,
}: {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  nodes: any[];
  loading?: boolean;
  error?: string | null;
  onAdd: (key: string) => void;
  inCanvas?: (key: string) => boolean;
}) {
  return (
    <SideDrawer
      trigger="hover"
      open={open}
      onOpen={onOpen}
      onClose={onClose}
      title="可选节点"
      icon={<Blocks className="icon" />}
      size="sm"
    >
      {loading && <div className="sans-note text-muted-foreground">加载中…</div>}
      {error && <div className="sans-note text-destructive">{error}</div>}

      {!loading && !error && nodes.length === 0 && (
        <div className="sans-note text-muted-foreground">没有可选节点</div>
      )}

      <div className="flex flex-col gap-2">
        {nodes.map(n => {
          const used = inCanvas?.(n.key);
          return (
            <div
              key={n.key}
              onClick={() => { if (!used) onAdd(n.key); }}
              title={used ? "已在画布中，一个算子只放一次" : "加入画布"}
              className={`card-slot card-slot--tight flex flex-col gap-1 ${used ? "disabled" : "hover"}`}
            >
              <div className="flex items-center justify-between gap-2 w-full min-w-0">
                <span className="text-xs font-bold text-foreground truncate">{n.display_name}</span>
                {used
                  ? <span className="sans-note text-muted-foreground shrink-0">已放</span>
                  : <Plus className="icon text-muted-foreground shrink-0" />}
              </div>
              <CodeTag>{n.key}</CodeTag>
            </div>
          );
        })}
      </div>
    </SideDrawer>
  );
}
