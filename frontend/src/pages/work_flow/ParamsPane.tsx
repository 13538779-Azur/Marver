import { useEffect, useState } from "react";
import { Button, NumberInput, TextInput } from "@/widgets";
import { Panel } from "@/widgets";
import { useToast } from "@/widgets";
import { saveOpsParams, listOpsParams } from "@/services/serviceWorkFlow";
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
  const [saved, setSaved] = useState<Record<string, any>>({});
  // key 就是 func（带下划线），ops_params 以它作 operator；不能用文件名 stem
  const operator = String(meta?.key || node?.data?.type || "");
  const slot = meta?.slot || "";
  // 参数沿用来源算子时，面板只读显示来源的值
  const from = (meta?.params_from || "").trim();
  const [inherited, setInherited] = useState<Record<string, any>>({});
  // 显示值 = 已存参数 + 节点上的编辑值（节点优先）
  const params: Record<string, any> = from
    ? inherited
    : { ...saved, ...((node?.data?.params || {}) as Record<string, any>) };

  // 打开面板时回填已存参数（ops_params 最新一版）；无记录就保持空
  useEffect(() => {
    if (!operator) return;
    let alive = true;
    listOpsParams(operator, slot)
      .then((rows) => {
        if (alive) setSaved((rows[0]?.params as Record<string, any>) || {});
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [operator, slot]);

  // 来源算子的参数：只读展示，不参与本节点的保存
  useEffect(() => {
    if (!from) return;
    let alive = true;
    listOpsParams(from, from)
      .then((rows) => {
        if (alive) setInherited((rows[0]?.params as Record<string, any>) || {});
      })
      .catch(() => {});
    return () => { alive = false; };
  }, [from]);
  const aux = (meta?.schema_aux || []) as ParamField[];

  const renderField = (f: ParamField) => {
    const raw = params[f.key];
    const shown = raw ?? "";
    const isNum = f.type === "number";
    // object（阈值这类 dict）：交给标准件 AxisFields —— 键序以契约 params_keys 为准，不排序
    const isObj = f.type === "object";
    if (isObj) {
      const cur = ((raw && typeof raw === "object" ? raw : {}) || {}) as Record<string, number>;
      const dk = f.params_keys || [];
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
            disabled={!!from}
          />
        ) : (
          <Txt
            value={shown == null ? "" : String(shown)}
            onChange={(v: any) => onChange(f.key, v)}
            disabled={!!from}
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
      // 只提交真正填过的值；空值一律不落盘，交给校验报「未配置」
      const payload: Record<string, any> = {};
      [...fields, ...aux].forEach((f) => {
        const v = params[f.key];
        if (v === undefined || v === null || v === "") return;
        if (typeof v === "object" && Object.keys(v as object).length === 0) return;
        payload[f.key] = v;
      });
      const r = await saveOpsParams(operator, slot, payload);
      setSaved(payload);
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
        <Button variant="primary" onClick={handleSave} disabled={!operator || !!from} className="w-full">
          保存参数
        </Button>
      </div>
    </Panel>
  );
}