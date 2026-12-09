/**
 * pages/label_def/ResultPanel.tsx —— 果的定义面板：右侧独立一栏（非浮层）。
 *
 * 布局：三个输入在上；选因子后逐行出只读文字（左侧引导线 + 标准标签文字），默认无内容。
 * 只做：收集人输入（Key / 中文名 / 组）、显示已选因子。
 * 不做：拼树、算分级、取数、画布、保存（保存按钮在右栏标题行）。
 */
import { useState } from "react";
import { CodeTag, ConfirmDialog, Dropdown, TextInput } from "@/widgets";

/** 一列因子的展示块：上行轨名 + 区间数字边界，下行档名串 */
export interface PickBlock {
  rail: string;
  /** 区间数字边界；暂为占位，等边界接入后填 "1.0 ~ 5.0" */
  bound: string;
  /** 两行：中文名 / 英文 key */
  lines: string[];
}


interface ResultPanelProps {
  labelKey: string;
  onKey: (v: string) => void;
  name: string;
  onName: (v: string) => void;
  /** 用户自定义组；空串表示“新建中”，未填名 */
  userGroup: string;
  onUserGroup: (v: string) => void;
  /** 已存在的用户组（来自已存标签的 user_group） */
  userGroups: string[];
  /** 新建分组：交给页面立即落盘（分组层自己的保存） */
  onCreateGroup: (name: string) => void;
  /** 每选一列因子出一块（两行）；空数组时整块不渲染 */
  pickBlocks: PickBlock[];
}

export function ResultPanel({
  labelKey,
  onKey,
  name,
  onName,
  userGroup,
  onUserGroup,
  userGroups,
  onCreateGroup,
  pickBlocks,
}: ResultPanelProps) {
  /** 新建分组：弹窗输入，确认才生效；与 userGroup 的实际值解耦 */
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <aside className="flex flex-1 flex-col min-h-0 rounded-lg border border-border bg-background overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col gap-block p-block overflow-auto">
        <label className="flex flex-col gap-micro">
          <span className="item-title">英文 Key</span>
          <TextInput value={labelKey} onChange={onKey} placeholder="留空自动生成" />
        </label>

        <label className="flex flex-col gap-micro">
          <span className="item-title">中文名</span>
          <TextInput value={name} onChange={onName} placeholder="例：涨停且放量" />
        </label>

        <div className="flex flex-col gap-micro">
          <span className="item-title">分组</span>
          <Dropdown
            value={userGroup}
            onChange={(v: string) => {
              if (v === "") {
                setDraft("");
                setCreating(true);
              } else {
                onUserGroup(v);
              }
            }}
            placeholder="选择或新建"
            options={[{ value: "", label: "新建…" }, ...userGroups.map(g => ({ value: g, label: g }))]}
          />

          <ConfirmDialog
            open={creating}
            title="新建分组"
            description="分组只影响展示归类，不改变规则"
            confirmLabel="创建"
            cancelLabel="取消"
            confirmDisabled={!draft.trim()}
            onConfirm={() => {
              const name = draft.trim();
              if (!name) return;
              onCreateGroup(name);
              setCreating(false);
              setDraft("");
            }}
            onCancel={() => {
              setCreating(false);
              setDraft("");
            }}
          >
            <TextInput value={draft} onChange={setDraft} placeholder="分组名，如 Kline结构" />
          </ConfirmDialog>
        </div>

        {pickBlocks.length > 0 && (
          <div className="border-l border-border/60 pl-md flex flex-col gap-md">
            {pickBlocks.map((b, i) => (
              <div key={i} className="flex flex-col gap-micro">
                <div className="flex items-baseline gap-text">
                  <span className="sans-main">{b.rail}</span>
                  {b.bound && <span className="mono-muted">{b.bound}</span>}
                </div>
                {b.lines.map((l, j) =>
                  j === 1 ? (
                    <div key={j} className="flex items-center gap-text self-start whitespace-nowrap">
                      {l.split(" / ").map((part, idx) => (
                        <CodeTag key={idx} tone="sub">{part}</CodeTag>
                      ))}
                    </div>
                  ) : (
                    <span key={j} className="sans-body self-start whitespace-nowrap">{l}</span>
                  ),
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
