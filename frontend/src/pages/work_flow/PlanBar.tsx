/**
 * PlanBar —— 顶栏操作条（纯显示）
 * 单行：左（选工单） / 右（新建 + 存储 + 静态校验）
 */
import { Save, Plus } from "lucide-react";
import { Button, RunButton, Dropdown } from "@/widgets";

export function PlanBar({
  plans,
  planName,
  dirty,
  saving,
  checking,
  onLoad,
  onSave,
  onCheck,
  onCreate,
}: {
  plans: string[];
  planName: string;
  dirty: boolean;
  saving: boolean;
  checking: boolean;
  onLoad: (name: string) => void;
  onSave: () => void;
  onCheck: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        {/* 👈 宽度改为 w-64 与下方面板对齐 */}
        <Dropdown
          value={planName}
          options={plans.map(p => ({ value: p, label: p }))}
          onChange={(v: string) => onLoad(v)}
          placeholder="选择工单"
          className="w-64 shrink-0"
        />
        {/* 👈 去掉了节点连线注释文字 */}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* 👈 图标统一直接传，去掉手写的 w/h 尺寸，由 Button 内部接管 */}
        <Button
          variant="secondary"
          icon={<Plus />}
          onClick={onCreate}
        >
          新建工单
        </Button>

        <Button
          variant="secondary"
          icon={<Save />}
          disabled={saving}
          onClick={onSave}
        >
          {saving ? "保存中…" : "存储工单"}
        </Button>

        <RunButton
          status="idle"
          label={checking ? "校验中…" : "静态校验"}
          onClick={onCheck}
        />
      </div>
    </div>
  );
}