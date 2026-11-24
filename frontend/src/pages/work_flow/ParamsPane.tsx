/**
 * ParamsPane —— 右侧阈值侧栏（常驻窄条，选中节点自动展开）
 */
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

import { CodeTag, NumberInput, TextInput } from "@/widgets";
import { SideDrawer } from "@/containers/SideDrawer";
import type { NodeMeta, ParamField } from "./useNodeLibrary";

const Num = NumberInput as any;
const Txt = TextInput as any;

export function ParamsPane({
  node,
  meta,
  fields,
  onChange,
  onClose,
}: {
  node: any | null;
  meta?: NodeMeta;
  fields: ParamField[];
  onChange: (key: string, value: any) => void;
  onClose: () => void;
}) {
  const [railOpen, setRailOpen] = useState(false);
  const params = (node?.data?.params || {}) as Record<string, any>;

  const close = () => { setRailOpen(false); onClose(); };

  return (
    <SideDrawer
      open={!!node || railOpen}
      onOpen={() => setRailOpen(true)}
      onClose={close}
      side="right"
      width="w-80"
      title={node ? `参数 · ${node.data?.label || node.id}` : "参数"}
      icon={<SlidersHorizontal className="icon" />}
    >
      {!node ? (
        <div className="text-xs text-muted-foreground">点击画布中的节点查看参数</div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <CodeTag>{node.data?.type || node.id}</CodeTag>
            {meta?.slot && <span className="text-[10px] text-muted-foreground">{meta.slot}</span>}
          </div>

          {fields.length === 0 ? (
            <div className="text-xs text-muted-foreground">该节点没有可配参数</div>
          ) : (
            <div className="flex flex-col gap-3">
              {fields.map((f) => {
                const raw = params[f.key];
                const shown = raw ?? f.default ?? "";
                const isNum = f.type === "number" || typeof f.default === "number";
                return (
                  <label key={f.key} className="flex flex-col gap-1">
                    <span className="text-[11px] text-foreground">{f.key}</span>
                    {isNum ? (
                      <Num
                        value={shown}
                        onChange={(v: any) => {
                          const s = typeof v === "string" ? v : v?.target?.value;
                          onChange(f.key, s === "" || s == null ? "" : Number(s));
                        }}
                      />
                    ) : (
                      <Txt
                        value={shown}
                        onChange={(v: any) => {
                          const s = typeof v === "string" ? v : v?.target?.value;
                          onChange(f.key, s);
                        }}
                        placeholder={f.desc || ""}
                      />
                    )}
                    {(f.desc || f.default != null) && (
                      <span className="text-[10px] text-muted-foreground">
                        {f.desc}
                        {f.default != null ? ` · 默认 ${String(f.default)}` : ""}
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          {(meta?.emit?.length || meta?.depend_on?.length) ? (
            <div className="flex flex-col gap-2 pt-2 border-t border-border/50">
              {meta?.depend_on?.length ? (
                <div>
                  <div className="text-[10px] text-muted-foreground mb-1">依赖</div>
                  <div className="flex flex-wrap gap-1">
                    {meta.depend_on.map(c => <CodeTag key={c}>{c}</CodeTag>)}
                  </div>
                </div>
              ) : null}
              {meta?.emit?.length ? (
                <div>
                  <div className="text-[10px] text-muted-foreground mb-1">产出</div>
                  <div className="flex flex-wrap gap-1">
                    {meta.emit.map(c => <CodeTag key={c}>{c}</CodeTag>)}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </SideDrawer>
  );
}
