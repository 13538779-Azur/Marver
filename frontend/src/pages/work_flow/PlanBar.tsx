/**
 * PlanBar —— 顶栏操作条（纯显示）
 * 第一行：选工单（左） / 存储工单 + 静态校验（右，带进行中反馈）
 * 第二行：已选工单与规模（type-meta）
 * 不认识接口、不持状态，所有事件向上抛。
 */
import { Save, ShieldCheck } from "lucide-react";

import { Button } from "@/widgets";
import { Dropdown } from "@/widgets/selects/Dropdown";

export function PlanBar({
  plans,
  planName,
  dirty,
  saving,
  checking,
  nodeCount,
  edgeCount,
  onLoad,
  onSave,
  onCheck,
}: {
  plans: string[];
  planName: string;
  dirty: boolean;
  saving: boolean;
  checking: boolean;
  nodeCount: number;
  edgeCount: number;
  onLoad: (name: string) => void;
  onSave: () => void;
  onCheck: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Dropdown
          value={planName}
          options={plans.map(p => ({ value: p, label: p }))}
          onChange={(v: string) => onLoad(v)}
          placeholder="选择工单"
          className="w-64 shrink-0"
        />
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="secondary" onClick={onSave} icon={<Save className="icon" />}>
            {saving ? "保存中…" : "存储工单"}
          </Button>
          <Button variant="primary" onClick={onCheck} icon={<ShieldCheck className="icon" />}>
            {checking ? "校验中…" : "静态校验"}
          </Button>
        </div>
      </div>

      <div className="type-meta text-muted-foreground truncate">
        已选工单：{planName || "—"} · {nodeCount} 节点 · {edgeCount} 连线{dirty ? " · 有改动" : ""}
      </div>
    </div>
  );
}
