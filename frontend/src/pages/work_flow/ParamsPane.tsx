import { useState } from "react";
import { Button, NumberInput, TextInput } from "@/widgets";
import { Panel } from "@/widgets";
import { useToast } from "@/widgets";
import { saveOpsParams } from "@/services/serviceWorkFlow";
import { AxisFields } from "@/widgets";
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
  const [tab, setTab] = useState<"main" | "aux">("main");
  const params = (node?.data?.params || {}) as Record<string, any>;
  // key 就是 func（带下划线），ops_params 以它作 operator；不能用文件名 stem
  const operator = String(meta?.key || node?.data?.type || "");
  const slot = meta?.slot || "";
  const aux = (meta?.schema_aux || []) as ParamField[];

  const renderField = (f: ParamField) => {
    const raw = params[f.key];
    const shown = raw ?? f.default ?? "";
    const isNum = f.type === "number" || typeof f.default === "number";
    // object（阈值这类 dict）：交给标准件 AxisFields —— 键序以契约 default 为准，不排序
    const isObj = f.type === "object" || (!!f.default && typeof f.default === "object");
    if (isObj) {
      const cur = ((raw && typeof raw === "object" ? raw : f.default) || {}) as Record<string, number>;
      const dk = f.default && typeof f.default === "object" ? Object.keys(f.default) : [];
      const keys = dk.length ? [...dk, ...Object.keys(cur).filter((k) => !dk.includes(k))] : undefined;
      return (
        <div key={f.key} className="flex flex-col gap-micro">
          <span className="text-sm text-muted-foreground">{f.key}</span>
          <AxisFields value={cur} keys={keys} onChange={(next) => onChange(f.key, next)} />
        </div>
      );
    }
    return (
      <label key={f.key} className="flex flex-col gap-micro">
        <div className="flex min-w-0 items-baseline gap-text">
          <span className="text-sm truncate">{f.key}</span>
          {f.desc && <span className="text-sm text-muted-foreground truncate">{f.desc}</span>}
        </div>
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
      </label>
    );
  };

  const renderList = (list: ParamField[]) =>
    list.length === 0 ? (
      <div className="sans-note text-muted-foreground">无</div>
    ) : (
      <div className="flex flex-col gap-lg">{list.map(renderField)}</div>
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
      onClose();
    } catch (e: any) {
      showToast({ type: "failed", title: "保存失败", message: e?.message || "未知错误" });
    }
  };

  return (
    // 👈 恢复标准弹出模式：side 右侧弹出，带遮罩，默认宽度
    <Panel
      placement="side"
      side="left"
      size="auto"
      scrim
      open={!!node}
      onScrimClick={onClose}
      className="!w-64 flex h-full flex-col"
    >
      <div className="shrink-0 flex items-stretch border-b border-border">
        <button
          onClick={() => setTab("main")}
          className={`page-tab flex-1 h-9 -mb-px border-b-2 ${
            tab === "main" ? "text-foreground border-b-primary" : "text-muted-foreground border-b-transparent"
          }`}
        >业务配置</button>
        <button
          onClick={() => setTab("aux")}
          className={`page-tab flex-1 h-9 -mb-px border-b-2 border-l border-l-border ${
            tab === "aux" ? "text-foreground border-b-primary" : "text-muted-foreground border-b-transparent"
          }`}
        >辅助阈值</button>
      </div>

      <div className="shrink-0 px-md py-text flex items-center gap-text">
        <span className="sans-faint truncate">{node ? (node.data?.label || node.id) : "参数"}</span>
        {meta?.key && <span className="mono-faint truncate">{meta.key}</span>}
      </div>

      <div className="flex-1 overflow-y-auto p-md">
        {!node ? null : (
          fields.length === 0 && aux.length === 0
            ? <div className="sans-note text-muted-foreground">该节点没有可配参数</div>
            : renderList(tab === "main" ? fields : aux)
        )}
      </div>

      <div className="shrink-0 border-t border-border p-md">
        <Button variant="primary" onClick={handleSave} disabled={!operator} className="w-full">
          保存参数
        </Button>
      </div>
    </Panel>
  );
}