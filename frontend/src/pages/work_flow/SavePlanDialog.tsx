/**
 * SavePlanDialog —— 存储工单的命名弹层（纯显示）
 * 打开时输入框已预填最后一步的名称，用户可改、可清空（清空由后端自动命名）。
 */
import { useEffect, useState } from "react";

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

  // 每次打开都重新预填，避免上一次的输入残留
  useEffect(() => {
    if (open) setName(initialName);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-background/70" onClick={onCancel}>
      <div
        className="w-96 bg-card border border-border rounded-lg p-4 flex flex-col gap-3"
        onClick={e => e.stopPropagation()}
      >
        <div className="text-xs font-bold text-foreground">存储工单</div>
        <TextInput value={name} onChange={setName} placeholder="工单名" />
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
