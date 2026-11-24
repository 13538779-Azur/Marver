/**
 * NodePicker —— 可选节点侧栏（左侧常驻窄条，点击展开）
 */
import { useMemo, useState } from "react";
import { Blocks, Plus } from "lucide-react";

import { CodeTag, TextInput } from "@/widgets";
import { SideDrawer } from "@/containers/SideDrawer";
import type { NodeMeta } from "./useNodeLibrary";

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
  nodes: NodeMeta[];
  loading?: boolean;
  error?: string;
  onAdd: (key: string) => void;
  inCanvas?: (key: string) => boolean;
}) {
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const k = q.trim().toLowerCase();
    if (!k) return nodes;
    return nodes.filter(n =>
      n.display_name.toLowerCase().includes(k) || n.key.toLowerCase().includes(k));
  }, [nodes, q]);

  return (
    <SideDrawer
      trigger="hover"
      open={open}
      onOpen={onOpen}
      onClose={onClose}
      title="可选节点"
      icon={<Blocks className="icon" />}
    >
      <TextInput
        value={q}
        onChange={(v: any) => setQ(typeof v === "string" ? v : v?.target?.value ?? "")}
        placeholder="搜索名称或函数名"
        className="mb-3"
      />

      {loading && <div className="text-xs text-muted-foreground">加载中…</div>}
      {error && <div className="text-xs text-destructive">{error}</div>}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-xs text-muted-foreground">没有匹配的节点</div>
      )}

      <div className="flex flex-col gap-2">
        {filtered.map(n => {
          const used = inCanvas?.(n.key);
          return (
            <div
              key={n.key}
              className={`item item-block flex-col items-start gap-1 ${used ? "disabled" : "hover"}`}
              onClick={() => { if (!used) onAdd(n.key); }}
              title={used ? "已在画布中，一个算子只放一次" : "加入画布"}
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-xs font-bold text-foreground truncate">{n.display_name}</span>
                {used
                  ? <span className="text-[10px] text-muted-foreground">已在画布</span>
                  : <Plus className="icon text-muted-foreground" />}
              </div>
              <CodeTag>{n.key}</CodeTag>
            </div>
          );
        })}
      </div>
    </SideDrawer>
  );
}
