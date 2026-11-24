/**
 * SavePlanDialog —— 存储工单的命名弹层（纯显示）
 * 工单名可留空，留空由后端自动生成（最后一步文件名 + 时间戳）。
 */
import { useState } from "react";

import { Button } from "@/widgets";
import { TextInput } from "@/widgets/inputs/TextInput";

export function SavePlanDialog({
  open,
  initialName,
  saving,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  initialName: string;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: (name: string) => void;
}) {
  const [name, setName] = useState(initialName);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/70" onClick={onCancel}>
      <div
        className="w-96 bg-card border border-border rounded-[var(--radius)] p-4 flex flex-col gap-3"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-xs font-bold text-foreground">存储工单</div>
        <div className="type-meta text-muted-foreground">留空则自动命名为「最后一步文件名 + 时间戳」</div>
        <TextInput value={name} onChange={setName} placeholder="工单名（可留空）" />
        <div className="flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>取消</Button>
          <Button variant="primary" disabled={saving} onClick={() => onConfirm(name)}>
            {saving ? "保存中…" : "确认存储"}
          </Button>
        </div>
      </div>
    </div>
  );
}
