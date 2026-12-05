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
  // key 就是 func（带下划线），ops_params 以它作 operator；不能用文件名 stem
  const operator = String(meta?.key || node?.data?.type || "");
  const slot = meta?.slot || "";
  const aux = (meta?.schema_aux || []) as ParamField[];

  const renderField = (f: ParamField) => {
    const raw = params[f.key];
    const shown = raw ?? f.default ?? "";
    const isNum = f.type === "number" || typeof f.default === "number";
    // object（阈值这类 dict）：子键从当前值里取，不写死；只展开一层
    // 边界挂在一条轴上一上一下交错；纯均分摆位，不按数值比例（无公共量纲，按比例会假装成刻度）
    const isObj = f.type === "object" || (!!f.default && typeof f.default === "object");
    if (isObj) {
      const cur = ((raw && typeof raw === "object" ? raw : f.default) || {}) as Record<string, any>;
      // 键序以契约 default 为准（那是顺序的唯一事实源）；值里多出来的键按原序追加
      const base = f.default && typeof f.default === "object" ? Object.keys(f.default) : [];
      const keys = base.length
        ? [...base, ...Object.keys(cur).filter((k) => !base.includes(k))]
        : Object.keys(cur);
      const cell = (sk: string) => {
        const up = keys.indexOf(sk) % 2 === 0;
        return (
          <div key={sk} className="flex min-w-0 flex-col gap-1">
            {up ? <span className="sans-note text-center">{sk}</span> : null}
            <Num
              value={cur[sk] == null || cur[sk] === "" ? null : Number(cur[sk])}
              onChange={(v: any) => {
                if (v === null || v === undefined || v === "") return;
                onChange(f.key, { ...cur, [sk]: Number(v) });
              }}
            />
            {up ? null : <span className="sans-note text-center">{sk}</span>}
          </div>
        );
      };
      return (
        <div key={f.key} className="flex flex-col gap-1">
          <span className="sans-note">{f.key}</span>
          <div className="grid grid-cols-4 gap-2">
            {keys.map((sk, i) => (i % 2 === 0 ? cell(sk) : <div key={sk} />))}
          </div>
          <div className="grid grid-cols-4 gap-2 border-t border-border">
            {keys.map((sk) => (
              <div key={sk} className="flex justify-center">
                <span className="-mt-[5px] h-2 w-2 rounded-full bg-border" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-4 gap-2">
            {keys.map((sk, i) => (i % 2 === 1 ? cell(sk) : <div key={sk} />))}
          </div>
        </div>
      );
    }
    return (
      <label key={f.key} className="flex flex-col gap-1">
        <span className="sans-note">{f.key}</span>
        {isNum ? (
          <Num
            value={shown === "" || shown == null ? null : Number(shown)}
            onChange={(v: any) => onChange(f.key, v)}
          />
        ) : (
          <Txt
            value={shown == null ? "" : String(shown)}
            onChange={(v: any) => onChange(f.key, v)}
          />
        )}
        {f.desc && <span className="sans-note">{f.desc}</span>}
      </label>
    );
  };

  const renderGroup = (title: string, list: ParamField[]) => (
    <div className="flex flex-col gap-2">
      <div className="sans-note">{title}</div>
      <div className="flex flex-col gap-3">{list.map(renderField)}</div>
    </div>
  );

  const handleSave = async () => {
    if (!operator) return;
    try {
      // 面板显示什么就存什么：没改过的键按默认值一起落盘，保证每行 ops_params 自洽
      const payload: Record<string, any> = {};
      [...fields, ...aux].forEach((f) => {
        const v = params[f.key];
        payload[f.key] = v !== undefined ? v : f.default;
      });
      const r = await saveOpsParams(operator, slot, payload);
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

            {fields.length === 0 && aux.length === 0 ? (
              <div className="text-xs text-muted-foreground">该节点没有可配参数</div>
            ) : null}
            {fields.length > 0 ? renderGroup("主参数", fields) : null}
            {aux.length > 0 ? renderGroup("评估参数", aux) : null}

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