/**
 * useNodeLibrary —— 可选节点（算子）清单
 * 唯一来源：GET /api/assets/nodes（后端由 registry 过滤 is_node=True）
 * 接口返回的是 registry 原始条目（func / contract.*），这里归一成 NodeMeta。
 * 不含画布状态；只提供清单与按 key 取 schema。
 */
import { useCallback, useEffect, useState } from "react";

export type ParamField = {
  key: string;
  type: string;          // text | number | ...
  default: any;
  desc: string;
  required: boolean;
};

export type NodeMeta = {
  key: string;           // func
  display_name: string;
  label?: string;
  slot?: string;
  path?: string;
  file?: string;
  schema: ParamField[];
  schema_aux: ParamField[];
  emit: string[];
  emit_aux: string[];
  depend_on: string[];
  reads: unknown[];
};

/** contract.params 可能是 {k: {type, default, desc}} 也可能是 {k: 10}，两种都铺平 */
function flattenParams(p: any): ParamField[] {
  if (!p || typeof p !== "object" || Array.isArray(p)) return [];
  return Object.entries(p).map(([key, v]: [string, any]) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const d = v.default ?? null;
      return {
        key,
        type: v.type ?? (typeof d === "number" ? "number" : "text"),
        default: d,
        desc: v.desc ?? v.description ?? "",
        required: v.required ?? (d === null),
      };
    }
    // 纯值写法：数字=默认值；字符串=说明文字（不作为默认值）
    if (typeof v === "number") {
      return { key, type: "number", default: v, desc: "", required: false };
    }
    return { key, type: "text", default: null, desc: v == null ? "" : String(v), required: false };
  });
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
    emit: n.emit ?? c.emit ?? [],
    emit_aux: n.emit_aux ?? c.emit_aux ?? [],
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
