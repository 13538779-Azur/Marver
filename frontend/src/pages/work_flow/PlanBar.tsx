/**
 * PlanBar —— 顶栏操作条（纯显示）
 * 单行：左（选工单） / 右（新建 + 存储 + 静态校验）
 */
import { Save, Plus, List } from "lucide-react";
import { Button, RunButton, Dropdown, IconButton } from "@/widgets";
import type { PlanBrief } from "@/services/serviceWorkFlow";

export function PlanBar({
  plans,
  workPlan,
  saving,
  checking,
  onLoad,
  onSave,
  onCheck,
  onCreate,
  onManage,
}: {
  plans: PlanBrief[];
  workPlan: string;
  saving: boolean;
  checking: boolean;
  onLoad: (name: string) => void;
  onSave: () => void;
  onCheck: () => void;
  onCreate: () => void;
  onManage: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-md">
      <div className="flex items-center gap-md min-w-0">
        {/* 👈 宽度改为 w-64 与下方面板对齐 */}
        <Dropdown
          value={workPlan}
          options={plans.map(p => ({
            value: p.work_plan,
            label: p.work_plan_stamp ? `${p.work_plan} · ${p.work_plan_stamp}` : p.work_plan,
          }))}
          onChange={(v: string) => onLoad(v)}
          placeholder="选择工单"
          className="w-panel shrink-0"
        />
        <IconButton title="工单列表" onClick={onManage}>
          <List className="w-3.5 h-3.5" />
        </IconButton>
        {/* 👈 去掉了节点连线注释文字 */}
      </div>

      <div className="flex items-center gap-md shrink-0">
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