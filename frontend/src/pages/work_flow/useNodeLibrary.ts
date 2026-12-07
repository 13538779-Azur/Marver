/**
 * useNodeLibrary —— 可选节点（算子）清单
 * 唯一来源：GET /api/assets/nodes（后端由 registry 过滤 is_node=True）
 * 接口返回的是 registry 原始条目（func / contract.*），这里归一成 NodeMeta。
 * 不含画布状态；只提供清单与按 key 取 schema。
 */
import { useCallback, useEffect, useState } from "react";

export type ParamField = {
  key: string;
  type: string;          // text | number | object
  params_keys: string[]; // object 类型的键序（无默认值，只给形状）
  desc: string;
  required: boolean;
};

/** 产出列：后端可能给字符串或 {key,label}，前端一律归一成对象 */
export type EmitCol = { key: string; label: string };

export type NodeMeta = {
  key: string;           // func
  display_name: string;
  label?: string;
  slot?: string;
  params_from?: string;   // 参数沿用哪个算子（空=自己配）
  path?: string;
  file?: string;
  schema: ParamField[];
  schema_aux: ParamField[];
  emit: EmitCol[];
  emit_aux: EmitCol[];
  depend_on: string[];
  reads: unknown[];
};

/** contract.params 可能是 {k: {type, default, desc}} 也可能是 {k: 10}，两种都铺平 */
function flattenParams(p: any): ParamField[] {
  if (!p || typeof p !== "object" || Array.isArray(p)) return [];
  return Object.entries(p).map(([key, v]: [string, any]) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      return {
        key,
        type: v.type ?? "text",
        params_keys: Array.isArray(v.params_keys) ? v.params_keys : [],
        desc: v.desc ?? v.description ?? "",
        required: true,
      };
    }
    // 纯值写法：数字=默认值；字符串=说明文字（不作为默认值）
    if (typeof v === "number") {
      return { key, type: "number", params_keys: [], desc: "", required: true };
    }
    return { key, type: "text", params_keys: [], desc: v == null ? "" : String(v), required: true };
  });
}

function toEmitCols(v: any): EmitCol[] {
  if (!Array.isArray(v)) return [];
  return v.map((it: any) =>
    typeof it === "string"
      ? { key: it, label: it }
      : { key: it?.key ?? "", label: it?.label || it?.key || "" },
  ).filter((c: EmitCol) => c.key);
}

function normalize(n: any): NodeMeta {
  const c = n.contract || {};
  const path = String(n.path || "");
  const file = n.file || (path ? path.split("/").pop() || "" : "");
  return {
    key: n.key ?? n.func ?? n.id,
    display_name: n.display_name ?? c.display_name ?? n.func ?? n.id,
    slot: n.slot ?? c.slot ?? "",
    path,
    file,
    schema: Array.isArray(n.schema) ? n.schema : flattenParams(n.params ?? c.params),
    schema_aux: Array.isArray(n.schema_aux) ? n.schema_aux : flattenParams(c.params_aux),
    params_from: n.params_from ?? c.params_from ?? "",
    emit: toEmitCols(n.emit ?? c.emit),
    emit_aux: toEmitCols(n.emit_aux ?? c.emit_aux),
    depend_on: n.depend_on ?? c.depend_on ?? [],
    reads: n.reads ?? c.reads ?? [],
  };
}

export function useNodeLibrary() {
  const [nodes, setNodes] = useState<NodeMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const reload = useCallback(() => {
    setLoading(true);
    fetch("/api/assets/nodes")
      .then(r => r.json())
      .then(d => {
        if (d.status !== "success") {
          setError(d.msg || "节点清单加载失败");
          return;
        }
        const raw = d.nodes ?? d.data ?? [];
        setNodes(Array.isArray(raw) ? raw.map(normalize) : []);
        setError("");
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const byKey = useCallback((key: string) => nodes.find(n => n.key === key), [nodes]);
  const schemaOf = useCallback((key: string): ParamField[] => byKey(key)?.schema ?? [], [byKey]);

  return { nodes, loading, error, reload, byKey, schemaOf };
}
