import { SlidersHorizontal } from "lucide-react";
import { CodeTag, NumberInput, TextInput } from "@/widgets";
import { Panel } from "@/widgets";
import { useToast } from "@/widgets";
import { saveOpsParams } from "@/services/serviceWorkFlow";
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
  const { showToast } = useToast();
  const params = (node?.data?.params || {}) as Record<string, any>;
  const operator = meta?.file
    ? String(meta.file).replace(/\.py$/, "")
    : String(node?.data?.type || "").replace(/^_+/, "");
  const slot = meta?.slot || "";

  const handleSave = async () => {
    if (!operator) return;
    try {
      const r = await saveOpsParams(operator, slot, params);
      showToast({ type: "done", title: "参数已保存", message: r.ops_params_stamp || operator });
    } catch (e: any) {
      showToast({ type: "failed", title: "保存失败", message: e?.message || "未知错误" });
    }
  };

  return (
    // 👈 恢复标准弹出模式：side 右侧弹出，带遮罩，默认宽度
    <Panel 
      placement="side" 
      side="right" 
      size="sm" 
      scrim 
      open={!!node} 
      onScrimClick={onClose}
      className="flex flex-col w-64"
    >
      <div className="h-10 px-3 flex items-center justify-between border-b border-border shrink-0">
        <div className="flex items-center gap-2 truncate">
          <SlidersHorizontal className="icon text-primary shrink-0" />
          <span className="item-title truncate">{node ? `参数 · ${node.data?.label || node.id}` : "参数"}</span>
        </div>
        <button className="sans-note hover:text-foreground transition-colors" onClick={onClose}>关闭</button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {!node ? null : (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <CodeTag>{operator || node.data?.type || node.id}</CodeTag>
              {meta?.slot && <span className="sans-note">{meta.slot}</span>}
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
                      <span className="sans-note">{f.key}</span>
                      {isNum ? (
                        <Num value={shown} placeholder="" onChange={(v: any) => {
                          const s = typeof v === "string" ? v : v?.target?.value;
                          onChange(f.key, s === "" || s == null ? "" : Number(s));
                        }} />
                      ) : (
                        <Txt value={shown} onChange={(v: any) => {
                          const s = typeof v === "string" ? v : v?.target?.value;
                          onChange(f.key, s);
                        }} placeholder="" />
                      )}
                      {f.desc && <span className="sans-note">{f.desc}</span>}
                    </label>
                  );
                })}
              </div>
            )}

            <button
              onClick={handleSave}
              disabled={!operator}
              className="h-8 rounded-md bg-primary text-primary-foreground sans-note hover:opacity-90 transition-opacity disabled:opacity-40"
            >
              保存参数
            </button>

            {(meta?.emit?.length || meta?.depend_on?.length) ? (
              <div className="flex flex-col gap-2 pt-2 border-t border-border/50">
                {meta?.depend_on?.length ? (
                  <div>
                    <div className="sans-note mb-1">依赖</div>
                    <div className="flex flex-wrap gap-1">{meta.depend_on.map(c => <CodeTag key={c}>{c}</CodeTag>)}</div>
                  </div>
                ) : null}
                {meta?.emit?.length ? (
                  <div>
                    <div className="sans-note mb-1">产出</div>
                    <div className="flex flex-wrap gap-1">{meta.emit.map(c => <CodeTag key={c}>{c}</CodeTag>)}</div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Panel>
  );
}